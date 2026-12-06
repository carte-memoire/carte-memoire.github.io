import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  CASE_FORMATS, alignmentGrid, coverRatio, foldAt, foldRange, insetQuad, outputSize, pointInQuad, rotatePhoto, warpFolded, type FormatChoice, type Point, type Quad,
} from '../lib/coverPhoto';
import { encodeImage } from '../lib/images';
import { errorMessage } from '../lib/errors';
import { tr } from '../lib/i18n';

const HANDLE = 15; // rayon des poignées, en pixels d'écran
const LOUPE = 112; // taille de la loupe
const ZOOM = 3;
const NO_GUIDES: number[] = [];

// Les coins forment-ils un quadrilatère « propre » (convexe, dans le bon ordre) ?
function isConvex(q: Quad): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    if (sign === 0) sign = Math.sign(cross);
    else if (Math.sign(cross) !== sign) return false;
  }
  return true;
}

// Recadrage d'une photo de jaquette : on pose chaque coin sur un coin de la boîte
// (toucher l'image déplace le coin le plus proche), l'aperçu montre le résultat redressé.
// `formats` : les formats proposés (par défaut, les boîtes des consoles) ; `maxSize` : la
// taille de l'image finale (verso : plus grande, pour que son texte reste lisible) ;
// `formatHint` : une explication sous les formats (où poser les coins)
export function CoverEditor<F extends string>({ image, quad: initialQuad, format, onFormat, onBack, onDone, backLabel = tr('Autre photo'), doneLabel = tr('Valider ce recadrage'),
  formats = CASE_FORMATS as unknown as FormatChoice<F>[], formatsLabel = tr('Format de la jaquette'), formatHint, maxSize = [480, 672] }: {
  image: HTMLCanvasElement;
  quad?: Quad;
  format: F;
  onFormat: (format: F) => void;
  formats?: FormatChoice<F>[];
  formatsLabel?: string;
  formatHint?: string;
  maxSize?: [number, number];
  onBack: () => void;
  onDone: (blob: Blob) => Promise<void> | void;
  backLabel?: string;
  doneLabel?: string;
}) {
  const [source, setSource] = useState(image);
  const [quad, setQuad] = useState<Quad>(initialQuad ?? insetQuad(image.width, image.height));
  const [drag, setDrag] = useState<number | null>(null);
  const [scale, setScale] = useState(1); // pixels de la photo par pixel d'écran
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const holder = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const loupe = useRef<HTMLCanvasElement>(null);
  // Traits de pli du format choisi (verso avec ses tranches), sur la photo et sur l'aperçu : s'ils ne
  // tombent pas sur les plis de la feuille, les coins sont mal posés
  const guides = formats.find((f) => f.value === format)?.guides ?? NO_GUIDES;
  // Les plis réels de la feuille photographiée, réglables (poignées sur les traits) quand le verso
  // n'a pas les mesures standard : chaque bande est alors redressée à part (warpFolded). Repartent
  // des mesures standard à chaque changement de format
  const [foldState, setFoldState] = useState<{ format: F; folds: number[] }>({ format, folds: guides });
  const folds = foldState.format === format ? foldState.folds : guides;
  const setFolds = (next: number[]) => setFoldState({ format, folds: next });
  const [foldDrag, setFoldDrag] = useState<number | null>(null);
  const adjusted = folds.some((f, i) => Math.abs(f - guides[i]) > 1e-4);
  // Grille d'alignement, sur tous les recadrages : les lignes de texte et les bords de la jaquette
  // doivent la suivre ; masquable si elle gêne pour poser un coin
  const [showGrid, setShowGrid] = useState(true);
  const grid = showGrid && isConvex(quad) ? alignmentGrid(coverRatio(format, quad, formats)) : null;

  // La photo elle-même est affichée telle quelle (canvas, mis en forme par
  // .cover-editor-holder > canvas), sous les coins
  useEffect(() => {
    const box = holder.current;
    if (!box) return;
    box.replaceChildren(source);
    const observer = new ResizeObserver(() => {
      const width = source.getBoundingClientRect().width;
      if (width > 0) setScale(source.width / width);
    });
    observer.observe(source);
    return () => observer.disconnect();
  }, [source]);

  // Aperçu redressé, recalculé (en petit) à chaque déplacement
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const target = preview.current;
      if (!target || !isConvex(quad)) return;
      const { width, height } = outputSize(coverRatio(format, quad, formats), 150, 210);
      const out = warpFolded(source, quad, width, height, folds, guides);
      target.width = width;
      target.height = height;
      const context = target.getContext('2d')!;
      context.drawImage(out, 0, 0);
      context.save();
      const lines = showGrid ? alignmentGrid(coverRatio(format, quad, formats)) : null;
      if (lines) {
        context.lineWidth = 1;
        context.strokeStyle = 'rgba(255, 255, 255, 0.4)';
        for (const g of lines.cols) {
          const x = Math.round(g * width) + 0.5;
          context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke();
        }
        for (const g of lines.rows) {
          const y = Math.round(g * height) + 0.5;
          context.beginPath(); context.moveTo(0, y); context.lineTo(width, y); context.stroke();
        }
      }
      context.setLineDash([4, 3]);
      context.lineWidth = 1.5;
      context.strokeStyle = '#2fd6a6';
      for (const g of guides) {
        const x = Math.round(g * width) + 0.5;
        context.beginPath(); context.moveTo(x, 0); context.lineTo(x, height); context.stroke();
      }
      context.restore();
    });
    return () => cancelAnimationFrame(frame);
  }, [source, quad, format, formats, guides, folds, showGrid]);

  // Loupe : le coin déplacé, grossi, pour le poser précisément (le doigt le cache)
  useEffect(() => {
    const target = loupe.current;
    if (drag === null || !target) return;
    const p = quad[drag];
    const context = target.getContext('2d')!;
    const half = (LOUPE / 2 / ZOOM) * scale;
    context.fillStyle = '#000';
    context.fillRect(0, 0, LOUPE, LOUPE);
    context.drawImage(source, p.x - half, p.y - half, half * 2, half * 2, 0, 0, LOUPE, LOUPE);
    context.strokeStyle = '#2fd6a6';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(LOUPE / 2, 0); context.lineTo(LOUPE / 2, LOUPE);
    context.moveTo(0, LOUPE / 2); context.lineTo(LOUPE, LOUPE / 2);
    context.stroke();
  }, [drag, quad, source, scale]);

  function pointAt(e: PointerEvent<SVGSVGElement>): Point {
    const rect = svg.current!.getBoundingClientRect();
    return {
      x: Math.min(source.width, Math.max(0, ((e.clientX - rect.left) / rect.width) * source.width)),
      y: Math.min(source.height, Math.max(0, ((e.clientY - rect.top) / rect.height) * source.height)),
    };
  }

  function start(e: PointerEvent<SVGSVGElement>) {
    e.preventDefault();
    const p = pointAt(e);
    // Une poignée de pli sous le doigt : on règle ce pli
    if (isConvex(quad)) {
      const fold = folds.findIndex((g) => { const h = pointInQuad(quad, g, 0.5); return Math.hypot(h.x - p.x, h.y - p.y) < HANDLE * 1.6 * scale; });
      if (fold >= 0) {
        try { svg.current!.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
        setFoldDrag(fold);
        return;
      }
    }
    // Le coin le plus proche du doigt ; s'il est loin, il vient s'y poser
    let nearest = 0;
    quad.forEach((c, i) => { if (Math.hypot(c.x - p.x, c.y - p.y) < Math.hypot(quad[nearest].x - p.x, quad[nearest].y - p.y)) nearest = i; });
    if (Math.hypot(quad[nearest].x - p.x, quad[nearest].y - p.y) > HANDLE * 2 * scale) {
      setQuad((q) => q.map((c, i) => (i === nearest ? p : c)) as Quad);
    }
    // Le doigt peut sortir de l'image sans lâcher le coin
    try { svg.current!.setPointerCapture(e.pointerId); } catch { /* pointeur déjà relâché */ }
    setDrag(nearest);
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    if (foldDrag !== null) {
      const [min, max] = foldRange(guides, foldDrag);
      setFolds(folds.map((g, i) => (i === foldDrag ? foldAt(quad, pointAt(e), min, max) : g)));
      return;
    }
    if (drag === null) return;
    const p = pointAt(e);
    setQuad((q) => q.map((c, i) => (i === drag ? p : c)) as Quad);
  }

  function rotate(turn: 1 | -1) {
    const next = rotatePhoto(source, quad, turn);
    setSource(next.image);
    setQuad(next.quad);
  }

  async function validate() {
    if (!isConvex(quad)) return setError(tr('Les coins se croisent : replace chacun sur le coin correspondant de la jaquette.'));
    setBusy(true);
    setError('');
    try {
      const { width, height } = outputSize(coverRatio(format, quad, formats), ...maxSize);
      await onDone(await encodeImage(warpFolded(source, quad, width, height, folds, guides)));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const r = HANDLE * scale;
  const points = quad.map((p) => `${p.x},${p.y}`).join(' ');
  // Loupe du côté opposé au coin déplacé, pour ne pas être sous le doigt
  const loupeLeft = drag !== null && quad[drag].x < source.width / 2;

  return (
    <div className="cover-editor">
      <p className="hint">{tr('Place chaque rond sur un coin de la jaquette (touche ou clique près d’un coin pour l’y amener). L’aperçu montre le résultat redressé.')} {tr('Les lignes de texte et les bords doivent suivre la grille.')}{guides.length > 0 && <> {tr('Si les pointillés verts ne tombent pas sur les plis de la feuille, fais glisser leurs poignées jusqu’aux vrais plis.')}</>}</p>
      <div className="cover-editor-body">
        <div className="cover-editor-stage">
          <div className="cover-editor-frame">
          <div ref={holder} className="cover-editor-holder" />
          <svg ref={svg} className="cover-editor-overlay" viewBox={`0 0 ${source.width} ${source.height}`} preserveAspectRatio="none"
            onPointerDown={start} onPointerMove={move} onPointerUp={() => { setDrag(null); setFoldDrag(null); }} onPointerCancel={() => { setDrag(null); setFoldDrag(null); }}
            role="img" aria-label={tr('Coins de la jaquette sur la photo')}>
            <path className="cover-editor-shade" fillRule="evenodd" d={`M0 0H${source.width}V${source.height}H0Z M${points.replace(/ /g, ' L')}Z`} />
            <polygon className="cover-editor-edge" points={points} />
            {grid?.cols.map((g) => {
              const top = pointInQuad(quad, g, 0), bottom = pointInQuad(quad, g, 1);
              return <line key={`c${g}`} className="cover-editor-grid" x1={top.x} y1={top.y} x2={bottom.x} y2={bottom.y} />;
            })}
            {grid?.rows.map((g) => {
              const left = pointInQuad(quad, 0, g), right = pointInQuad(quad, 1, g);
              return <line key={`r${g}`} className="cover-editor-grid" x1={left.x} y1={left.y} x2={right.x} y2={right.y} />;
            })}
            {isConvex(quad) && folds.map((g, i) => {
              const top = pointInQuad(quad, g, 0), bottom = pointInQuad(quad, g, 1), mid = pointInQuad(quad, g, 0.5);
              return (
                <g key={i}>
                  <line className="cover-editor-guide" x1={top.x} y1={top.y} x2={bottom.x} y2={bottom.y} />
                  {/* La poignée du pli, au milieu : on la fait glisser jusqu'au vrai pli de la feuille */}
                  <rect className={foldDrag === i ? 'cover-editor-fold is-active' : 'cover-editor-fold'} x={mid.x - r * 0.55} y={mid.y - r * 1.4}
                    width={r * 1.1} height={r * 2.8} rx={r * 0.5} strokeWidth={2 * scale} />
                </g>
              );
            })}
            {quad.map((p, i) => (
              <circle key={i} className={drag === i ? 'cover-editor-handle is-active' : 'cover-editor-handle'} cx={p.x} cy={p.y} r={r} strokeWidth={2.5 * scale} />
            ))}
          </svg>
          </div>
          {drag !== null && <canvas ref={loupe} className={loupeLeft ? 'cover-editor-loupe is-right' : 'cover-editor-loupe'} width={LOUPE} height={LOUPE} aria-hidden="true" />}
        </div>
        <div className="cover-editor-side">
          <canvas ref={preview} className="cover-editor-preview" aria-label={tr('Aperçu de la jaquette recadrée')} />
          <div className="cover-editor-tools">
            <button type="button" className="button button-small" onClick={() => rotate(-1)} title={tr("Tourner d'un quart de tour vers la gauche")}>{tr('↺ Tourner')}</button>
            <button type="button" className="button button-small" onClick={() => rotate(1)} title={tr("Tourner d'un quart de tour vers la droite")}>{tr('↻ Tourner')}</button>
            <button type="button" className="link-button small" onClick={() => setQuad(insetQuad(source.width, source.height))}>{tr('Replacer les coins')}</button>
            {guides.length > 0 && (
              <button type="button" className="link-button small" disabled={!adjusted} onClick={() => setFolds(guides)}
                title={tr('Remettre les plis aux mesures standard du verso')}>
                {tr('Plis aux mesures standard')}
              </button>
            )}
            <button type="button" className="link-button small" aria-pressed={showGrid} onClick={() => setShowGrid((v) => !v)}>
              {showGrid ? tr('Masquer la grille') : tr('Afficher la grille')}
            </button>
          </div>
        </div>
      </div>
      <div className="pills" role="group" aria-label={formatsLabel}>
        {formats.map((f) => (
          <button key={f.value} type="button" className={f.value === format ? 'pill active' : 'pill'} aria-pressed={f.value === format} onClick={() => onFormat(f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      {formatHint && <p className="hint">{formatHint}</p>}
      {error && <p className="error">{error}</p>}
      <div className="actions">
        <button type="button" className="button" onClick={onBack} disabled={busy}>{backLabel}</button>
        <button type="button" className="button button-primary" onClick={validate} disabled={busy}>
          {busy ? tr('Préparation…') : doneLabel}
        </button>
      </div>
    </div>
  );
}
