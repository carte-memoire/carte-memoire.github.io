import { useEffect, useState } from 'react';
import { Dialog } from './Dialog';
import { formatNumber } from '../lib/format';
import { tr } from '../lib/i18n';

// La carte d'une collection, en image (1200 × 630, le format des aperçus de liens) : à poster
// sur Discord, un forum, un réseau social. Le pseudo, les chiffres, les consoles, les
// trophées, quelques jaquettes et l'adresse de la page. Dessinée dans le navigateur, rien
// n'est envoyé au serveur.
export interface CardData {
  username: string;
  avatarUrl: string | null;
  ownedGames: number;
  copies: number;
  complete: number;
  sealed: number;
  trophies: number;
  trophiesTotal: number;
  consoles: { name: string; count: number }[];
  covers: string[];
  url: string;
}

const W = 1200;
const H = 630;
// Les couleurs du site : les quatre symboles de la manette
const TRIANGLE = '#2fd6a6';
const CIRCLE = '#ff6b7d';
const CROSS = '#f4f4f3';
const SQUARE = '#ff86d9';
const MUTED = '#a3a3ab';
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";

// Une image d'un autre site (jaquettes, photo de profil) : le stockage autorise la lecture
// (CORS), sinon on s'en passe
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 8000);
    img.onload = () => { clearTimeout(timer); resolve(img); };
    img.onerror = () => { clearTimeout(timer); resolve(null); };
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Texte coupé avec « … » s'il dépasse la largeur
function fitText(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
  return `${t}…`;
}

// Le logo : les quatre symboles, petits
function drawSymbols(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.lineWidth = s * 0.16;
  ctx.strokeStyle = TRIANGLE;
  ctx.beginPath();
  ctx.moveTo(x + s / 2, y + s * 0.08); ctx.lineTo(x + s * 0.94, y + s * 0.86); ctx.lineTo(x + s * 0.06, y + s * 0.86); ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = CIRCLE;
  ctx.beginPath(); ctx.arc(x + s * 1.75, y + s / 2, s * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = CROSS;
  ctx.beginPath();
  ctx.moveTo(x + s * 2.65, y + s * 0.12); ctx.lineTo(x + s * 3.35, y + s * 0.88);
  ctx.moveTo(x + s * 3.35, y + s * 0.12); ctx.lineTo(x + s * 2.65, y + s * 0.88);
  ctx.stroke();
  ctx.strokeStyle = SQUARE;
  ctx.strokeRect(x + s * 3.95, y + s * 0.1, s * 0.8, s * 0.8);
}

export async function drawCard(d: CardData): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  // Fond : presque noir, un halo vert en haut à gauche et rose en bas à droite
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, color] of [[120, 40, 520, 'rgba(47, 214, 166, 0.16)'], [1150, 640, 620, 'rgba(255, 134, 217, 0.13)']] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(9, 9, 11, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // En-tête : le logo et le nom du site
  drawSymbols(ctx, 60, 52, 22);
  ctx.fillStyle = CROSS;
  ctx.font = `700 24px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Carte Mémoire', 186, 64);

  // Le pseudo, avec sa photo
  const avatar = d.avatarUrl ? await loadImage(d.avatarUrl) : null;
  let titleX = 60;
  if (avatar) {
    ctx.save();
    ctx.beginPath(); ctx.arc(60 + 40, 160, 40, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(avatar, 60, 120, 80, 80);
    ctx.restore();
    titleX = 160;
  }
  ctx.fillStyle = MUTED;
  ctx.font = `500 24px ${FONT}`;
  ctx.fillText(tr('La collection de'), titleX, 138);
  ctx.fillStyle = CROSS;
  ctx.font = `800 54px ${FONT}`;
  ctx.fillText(fitText(ctx, d.username, 600 - titleX + 60), titleX, 182);

  // Les chiffres : quatre cases
  const stats: [string, number, string][] = [
    [tr('jeu{0?x}', d.ownedGames > 1), d.ownedGames, TRIANGLE], [tr('exemplaire{0?s}', d.copies > 1), d.copies, CROSS],
    [tr('complet{0?s}', d.complete > 1), d.complete, CIRCLE], [tr('sous blister'), d.sealed, SQUARE],
  ];
  stats.forEach(([label, value, color], i) => {
    const x = 60 + i * 140;
    const y = 238;
    roundRect(ctx, x, y, 128, 104, 16);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `800 40px ${FONT}`;
    ctx.fillText(fitText(ctx, formatNumber(value), 108), x + 14, y + 42);
    ctx.fillStyle = MUTED;
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText(fitText(ctx, label, 108), x + 14, y + 80);
  });

  // Les consoles, en pastilles (les plus fournies d'abord)
  ctx.font = `600 20px ${FONT}`;
  let cx = 60;
  let cy = 386;
  for (const c of d.consoles.slice(0, 8)) {
    const text = `${c.name} · ${formatNumber(c.count)}`;
    const w = ctx.measureText(text).width + 28;
    if (cx + w > 600) { cx = 60; cy += 46; }
    if (cy > 440) break;
    roundRect(ctx, cx, cy - 18, w, 36, 18);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fill();
    ctx.fillStyle = CROSS;
    ctx.fillText(text, cx + 14, cy);
    cx += w + 10;
  }

  // Les trophées
  ctx.fillStyle = '#f1c75b';
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText(tr('{0} / {1} trophées', d.trophies, d.trophiesTotal), 60, 508);

  // L'adresse de la page
  ctx.fillStyle = MUTED;
  ctx.font = `500 20px ${FONT}`;
  ctx.fillText(fitText(ctx, d.url.replace(/^https?:\/\//, ''), 560), 60, 572);

  // Les jaquettes : jusqu'à neuf, chacune dans sa case sans être déformée ; avec peu de jeux,
  // des cases plus grandes (une seule, deux par deux, puis trois par trois), au centre de la zone
  const covers = (await Promise.all(d.covers.slice(0, 9).map(loadImage))).filter((i): i is HTMLImageElement => Boolean(i));
  const cols = covers.length <= 1 ? 1 : covers.length <= 4 ? 2 : 3;
  const rows = Math.ceil(covers.length / cols);
  const gap = 14;
  const area = 502;
  const cell = (area - gap * (cols - 1)) / cols;
  const gridX = W - 60 - area;
  const gridY = (H - (cell * rows + gap * (rows - 1))) / 2;
  covers.forEach((img, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const scale = Math.min(cell / img.naturalWidth, cell / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    const x = gridX + col * (cell + gap) + (cell - w) / 2;
    const y = gridY + row * (cell + gap) + (cell - h);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    roundRect(ctx, x, y, w, h, 6);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundRect(ctx, x, y, w, h, 6);
    ctx.clip();
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
  });

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(tr('Image impossible à créer.')))), 'image/png'));
}

// Le bouton et sa fenêtre : l'aperçu, « Télécharger » et, sur téléphone, « Partager »
export function ShareCardButton({ data }: { data: () => CardData }) {
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<{ url: string; file: File } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    let url = '';
    setImage(null);
    setError('');
    const d = data();
    drawCard(d).then((blob) => {
      if (!active) return;
      url = URL.createObjectURL(blob);
      setImage({ url, file: new File([blob], `carte-memoire-${d.username}.png`, { type: 'image/png' }) });
    }, (e: unknown) => { if (active) setError(e instanceof Error ? e.message : String(e)); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
    // data() lit l'état de la page au moment d'ouvrir la fenêtre
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const canShareFile = Boolean(image && navigator.canShare?.({ files: [image.file] }));
  async function shareFile() {
    if (!image) return;
    try {
      await navigator.share({ files: [image.file], title: tr('Ma collection · Carte Mémoire') });
    } catch { /* partage annulé */ }
  }

  return (
    <>
      <button type="button" className="button" onClick={() => setOpen(true)}>{tr('Image à partager')}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={tr('Ta carte de collection')} wide>
        <div className="share-card">
          {image ? <img src={image.url} alt={tr('Carte de la collection : chiffres, consoles, trophées et jaquettes')} className="share-card-preview" />
            : error ? <p className="error">{error}</p>
              : <div className="share-card-preview is-loading" aria-busy="true">{tr('Dessin de la carte…')}</div>}
          <p className="muted small">{tr('Une image à poster sur Discord, un forum ou un réseau social, avec l’adresse de ta page. Elle est dessinée sur ton appareil.')}</p>
          {image && (
            <div className="actions">
              <a className="button button-primary" href={image.url} download={image.file.name}>{tr('Télécharger l’image')}</a>
              {canShareFile && <button type="button" className="button" onClick={shareFile}>{tr('Partager')}</button>}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
