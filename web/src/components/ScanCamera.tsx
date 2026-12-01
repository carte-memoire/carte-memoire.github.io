import { useEffect, useRef, useState } from 'react';
import { normalizeBarcode } from '../lib/barcode';
import { tr } from '../lib/i18n';

// Lecture des codes-barres dans l'image de l'appareil photo. Tout se passe dans le
// navigateur : aucune image ne quitte l'appareil. Le lecteur intégré au navigateur
// (BarcodeDetector, Chrome sur Android) est utilisé s'il existe ; sinon ZXing, une
// bibliothèque chargée seulement à ce moment-là (iPhone, Firefox…).
// Seul l'intérieur du cadre est lu : l'image est découpée à sa place avant la lecture. Un
// code-barres ailleurs dans l'image (une autre boîte sur la pile) ne compte pas.

interface Detector {
  detect: (source: HTMLCanvasElement) => Promise<{ rawValue: string }[]>;
}

// La partie de l'image vidéo sous le cadre, copiée dans `canvas` (agrandie si elle est
// petite : les lecteurs lisent mieux un code d'au moins 640 pixels de large). La vidéo
// remplit sa zone sans être déformée (object-fit: cover) : on retrouve où tombe le cadre.
function cropToFrame(v: HTMLVideoElement, frame: HTMLElement, canvas: HTMLCanvasElement): boolean {
  const vw = v.videoWidth;
  const vh = v.videoHeight;
  if (!vw || !vh) return false;
  const view = v.getBoundingClientRect();
  const box = frame.getBoundingClientRect();
  const scale = Math.max(view.width / vw, view.height / vh);
  const offsetX = (view.width - vw * scale) / 2;
  const offsetY = (view.height - vh * scale) / 2;
  const sx = Math.max(0, (box.left - view.left - offsetX) / scale);
  const sy = Math.max(0, (box.top - view.top - offsetY) / scale);
  const sw = Math.min(vw - sx, box.width / scale);
  const sh = Math.min(vh - sy, box.height / scale);
  if (sw < 20 || sh < 20) return false;
  const zoom = Math.max(1, 640 / sw);
  canvas.width = Math.round(sw * zoom);
  canvas.height = Math.round(sh * zoom);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;
  ctx.drawImage(v, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return true;
}
interface DetectorClass {
  new (options: { formats: string[] }): Detector;
  getSupportedFormats?: () => Promise<string[]>;
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a'];

export function cameraError(e: unknown): string {
  const name = e instanceof DOMException ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return tr("Accès à l'appareil photo refusé. Autorise-le dans les réglages du navigateur (icône à gauche de l'adresse), puis réessaie.");
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return tr('Aucun appareil photo trouvé sur cet appareil.');
  if (name === 'NotReadableError') return tr("L'appareil photo est déjà utilisé par une autre application.");
  return tr("Impossible d'ouvrir l'appareil photo.");
}

// continuous : continue après chaque code (scan d'une pile de jeux) ; sinon s'arrête au premier
export function ScanCamera({ onCode, continuous = false }: { onCode: (code: string) => void; continuous?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLSpanElement>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [flash, setFlash] = useState(false);
  // Toujours la dernière version du rappel, sans relancer la caméra
  const callback = useRef(onCode);
  useEffect(() => { callback.current = onCode; });

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(tr("Ce navigateur ne permet pas d'utiliser l'appareil photo (il faut une page sécurisée en https)."));
      return;
    }
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let last = { code: '', at: 0 };
    const canvas = document.createElement('canvas');

    // Un code lu : clé de contrôle vérifiée, et pas deux fois le même coup sur coup
    const found = (raw: string) => {
      const code = normalizeBarcode(raw);
      if (!code || stopped) return;
      const now = Date.now();
      if (code === last.code && now - last.at < 3000) return;
      last = { code, at: now };
      navigator.vibrate?.(60);
      setFlash(true);
      setTimeout(() => setFlash(false), 400);
      if (!continuous) stop();
      callback.current(code);
    };

    const stop = () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };

    // Toutes les 150 ms : la partie sous le cadre, lue par `read` (qui donne les codes trouvés)
    const scanLoop = (read: (c: HTMLCanvasElement) => Promise<string[]>) => {
      const tick = async () => {
        if (stopped) return;
        const v = video.current;
        const f = frame.current;
        if (v && f && cropToFrame(v, f, canvas)) {
          try {
            for (const code of await read(canvas)) found(code);
          } catch { /* rien de lisible dans le cadre */ }
        }
        timer = setTimeout(tick, 150);
      };
      tick();
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
      } catch (e) {
        if (!stopped) setError(cameraError(e));
        return;
      }
      const v = video.current;
      if (stopped || !v) return stream.getTracks().forEach((t) => t.stop());
      v.srcObject = stream;
      await v.play().catch(() => undefined);
      setReady(true);

      const Native = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
      const supported = Native ? await Native.getSupportedFormats?.().catch(() => []) : [];
      if (Native && supported?.includes('ean_13')) {
        const detector = new Native({ formats: FORMATS.filter((f) => supported.includes(f)) });
        scanLoop(async (c) => (await detector.detect(c)).map((r) => r.rawValue));
      } else {
        const [{ BrowserMultiFormatOneDReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')]);
        if (stopped) return;
        const hints = new Map<number, unknown>([
          [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
          [DecodeHintType.TRY_HARDER, true],
        ]);
        const reader = new BrowserMultiFormatOneDReader(hints);
        // Rien de lu : ZXing lève une erreur, prise comme « aucun code »
        scanLoop(async (c) => [reader.decodeFromCanvas(c).getText()]);
      }
    })();

    return stop;
  }, [continuous]);

  return (
    <div className="scan-camera">
      {error ? (
        <p className="error">{error}</p>
      ) : (
        <div className={flash ? 'scan-view is-flash' : 'scan-view'}>
          <video ref={video} muted playsInline aria-label={tr("Image de l'appareil photo")} />
          <span ref={frame} className="scan-frame" aria-hidden="true" />
          {!ready && <span className="scan-wait">{tr("Ouverture de l'appareil photo…")}</span>}
        </div>
      )}
      {!error && <p className="hint center">{tr('Place le code-barres de la boîte dans le cadre, bien à plat et éclairé : seul l’intérieur du cadre est lu.')}</p>}
    </div>
  );
}
