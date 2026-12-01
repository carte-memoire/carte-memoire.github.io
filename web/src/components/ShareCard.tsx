import { useEffect, useRef, useState } from 'react';
import { Dialog } from './Dialog';
import { CARD_THEMES, loadCardFonts, rounded, symbols, textWidth, writeText, type CardTheme, type Ctx, type Rand } from './cardThemes';
import { formatNumber } from '../lib/format';
import { tr } from '../lib/i18n';

// La carte d'une collection, en image (1200 × 630, le format des aperçus de liens) : à poster
// sur Discord, un forum, un réseau social. Le pseudo, les chiffres, les consoles, les
// trophées, des jaquettes et l'adresse de la page, dans le design choisi (cardThemes.ts).
// Dessinée dans le navigateur, rien n'est envoyé au serveur.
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
  memberSince: string; // « octobre 2026 »
  // Jaquettes au choix (sa propre collection) : une par jeu ; sans cela, `covers` d'office
  choices?: CoverChoice[];
}

export interface CoverChoice {
  key: string;   // le jeu (une jaquette par jeu)
  url: string;   // l'image dessinée sur la carte
  thumb: string; // la vignette du sélecteur
  title: string;
}

const W = 1200;
const H = 630;
const THEME_KEY = 'carte-memoire:carte-design';
const MAX_COVERS = 9;
// Jaquettes choisies, par pseudo, sur cet appareil (comme le design)
const coversKey = (username: string) => `carte-memoire:carte-jaquettes:${username}`;
function savedCovers(username: string): string[] | null {
  try {
    const v = JSON.parse(localStorage.getItem(coversKey(username)) ?? 'null');
    return Array.isArray(v) && v.length > 0 ? v.filter((k) => typeof k === 'string').slice(0, MAX_COVERS) : null;
  } catch { return null; }
}

// Images d'un autre site (jaquettes, photo de profil) : le stockage autorise la lecture
// (CORS), sinon on s'en passe. Chargées une fois pour tous les designs.
const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!images.has(src)) {
    images.set(src, new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 8000);
      img.onload = () => { clearTimeout(timer); resolve(img); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = src;
    }));
  }
  return images.get(src)!;
}

// Un hasard toujours le même pour un même pseudo (étoiles, veines du bois, photos penchées)
function seeded(text: string): Rand {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ les jaquettes
type Img = HTMLImageElement;

// Grille : une seule grande, deux par deux, puis trois par trois, au centre de la zone
function coverGrid(ctx: Ctx, theme: CardTheme, covers: Img[], rand: Rand) {
  const cols = covers.length <= 1 ? 1 : covers.length <= 4 ? 2 : 3;
  const rows = Math.ceil(covers.length / cols);
  const gap = 16;
  const area = 500;
  const cell = (area - gap * (cols - 1)) / cols;
  const gridX = W - 60 - area;
  const gridY = (H - (cell * rows + gap * (rows - 1))) / 2;
  covers.forEach((img, i) => {
    const scale = Math.min(cell / img.naturalWidth, cell / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    const x = gridX + (i % cols) * (cell + gap) + (cell - w) / 2;
    const y = gridY + Math.floor(i / cols) * (cell + gap) + (cell - h);
    theme.cover(ctx, img, x, y, w, h, i, rand);
  });
}

// Deux étagères en verre : les jeux debout, côte à côte, posés sur le verre éclairé
function coverShelves(ctx: Ctx, theme: CardTheme, covers: Img[], rand: Rand) {
  const left = 668;
  const right = 1160;
  const shelves = [196, 390, 584];
  const height = 150;
  let k = 0;
  for (const base of shelves) {
    let x = left;
    const row: [Img, number, number][] = [];
    while (k < covers.length) {
      const img = covers[k];
      const w = (img.naturalWidth / img.naturalHeight) * height;
      if (x + w > right && row.length) break;
      row.push([img, x, w]);
      x += w + 12;
      k++;
    }
    // Centrées sur l'étagère
    const shift = (right - (x - 12)) / 2;
    // Le verre : une plaque claire, son chant lumineux et l'ombre dessous
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(left - 20, base + 10, right - left + 40, 14);
    const glass = ctx.createLinearGradient(0, base, 0, base + 12);
    glass.addColorStop(0, 'rgba(235, 255, 250, 0.85)'); glass.addColorStop(1, 'rgba(140, 200, 190, 0.45)');
    ctx.fillStyle = glass;
    ctx.fillRect(left - 24, base, right - left + 48, 10);
    row.forEach(([img, x0, w], i) => theme.cover(ctx, img, x0 + shift, base - height, w, height, i, rand));
    if (k >= covers.length) break;
  }
}

// Deux rangées posées au sol, en perspective (Synthwave : sur la grille, sous le soleil) :
// au fond, quatre petites près de l'horizon ; devant, trois grandes, chacune avec son reflet
function coverFloor(ctx: Ctx, theme: CardTheme, covers: Img[], rand: Rand) {
  const front = covers.slice(0, 3);
  const back = covers.slice(3, 7);
  const row = (list: Img[], base: number, maxHeight: number, maxWidth: number, reflect: boolean, first: number) => {
    if (!list.length) return;
    const gap = 14;
    const ratios = list.map((img) => img.naturalWidth / img.naturalHeight);
    const height = Math.min(maxHeight, (maxWidth - gap * (list.length - 1)) / ratios.reduce((a, b) => a + b, 0));
    const widths = ratios.map((r) => r * height);
    let x = 900 - (widths.reduce((a, b) => a + b, 0) + gap * (list.length - 1)) / 2;
    list.forEach((img, i) => {
      const w = widths[i];
      theme.cover(ctx, img, x, base - height, w, height, first + i, rand);
      if (reflect) {
        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.translate(x, base + 4);
        ctx.scale(1, -1);
        ctx.drawImage(img, 0, img.naturalHeight * 0.65, img.naturalWidth, img.naturalHeight * 0.35, 0, -height * 0.3, w, height * 0.3);
        ctx.restore();
        const fade = ctx.createLinearGradient(0, base + 4, 0, base + 4 + height * 0.3);
        fade.addColorStop(0, 'rgba(18, 0, 43, 0.25)'); fade.addColorStop(1, 'rgba(18, 0, 43, 1)');
        ctx.fillStyle = fade;
        ctx.fillRect(x, base + 4, w, height * 0.3);
      }
      x += w + gap;
    });
  };
  row(back, 438, 92, 440, false, 3);
  row(front, 572, 168, 500, true, 0);
}

// Photos instantanées : un cadre blanc, un peu penchées, un morceau de scotch en haut
function coverPolaroids(ctx: Ctx, theme: CardTheme, covers: Img[], rand: Rand) {
  const spots = [[770, 170], [990, 150], [880, 330], [700, 420], [1050, 430], [800, 560]];
  covers.slice(0, spots.length).forEach((img, i) => {
    const [cx, cy] = spots[i];
    const size = 170;
    const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((rand() - 0.5) * 0.3);
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(-w / 2 - 12, -h / 2 - 12, w + 24, h + 44);
    ctx.restore();
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    // Le scotch
    ctx.fillStyle = 'rgba(255, 236, 150, 0.75)';
    ctx.rotate((rand() - 0.5) * 0.4);
    ctx.fillRect(-34, -h / 2 - 26, 68, 24);
    ctx.restore();
  });
  void theme;
}

// ------------------------------------------------------------------ la carte
export async function drawCard(d: CardData, theme: CardTheme): Promise<Blob> {
  await loadCardFonts();
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const rand = seeded(`${d.username}-${theme.id}`);
  const c = theme.colors;

  // Une carte, pas une affiche : les coins arrondis (transparents autour)
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 34);
  ctx.clip();
  theme.background(ctx, rand);

  // La mise en page, réduite à la place prévue par le design (écran, étiquette…)
  ctx.save();
  if (theme.content) {
    const s = Math.min(theme.content.w / W, theme.content.h / H);
    ctx.translate(theme.content.x + (theme.content.w - W * s) / 2, theme.content.y + (theme.content.h - H * s) / 2);
    ctx.scale(s, s);
  }

  // En-tête : le logo et le nom du site
  if (theme.logo) theme.logo(ctx);
  else {
    symbols(ctx, 60, 52, 22);
    writeText(ctx, theme, 'Carte Mémoire', 186, 64, 24, c.brand, 700, 400, true);
  }

  // Le pseudo, avec sa photo
  const avatar = d.avatarUrl ? await loadImage(d.avatarUrl) : null;
  let titleX = 60;
  if (avatar) {
    ctx.save();
    ctx.beginPath(); ctx.arc(100, 165, 42, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(avatar, 58, 123, 84, 84);
    ctx.restore();
    ctx.strokeStyle = c.name;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(100, 165, 42, 0, Math.PI * 2); ctx.stroke();
    titleX = 164;
  }
  writeText(ctx, theme, tr('La collection de'), titleX, 140, 22, c.label, 500, 560 - titleX);
  const nameSize = theme.pixel ? 40 : 56;
  const nameWidth = Math.min(textWidth(ctx, theme, d.username, nameSize, 800, true), 600 - titleX);
  ctx.save();
  ctx.fillStyle = c.name;
  theme.nameStyle?.(ctx, titleX, 186, nameWidth);
  writeText(ctx, theme, d.username, titleX, 186, nameSize, ctx.fillStyle as string | CanvasGradient, 800, 600 - titleX, true);
  ctx.restore();

  // Les chiffres : quatre cases
  // (en police pixel, huit lettres tiennent dans une case : des libellés courts)
  const stats: [string, number][] = [
    [tr('jeu{0?x}', d.ownedGames > 1), d.ownedGames],
    [theme.pixel ? tr('exempl.') : tr('exemplaire{0?s}', d.copies > 1), d.copies],
    [tr('complet{0?s}', d.complete > 1), d.complete],
    [theme.pixel ? tr('blister') : tr('sous blister'), d.sealed],
  ];
  stats.forEach(([label, value], i) => {
    const x = 60 + i * 140;
    const y = 240;
    theme.box(ctx, x, y, 128, 104, i, rand);
    writeText(ctx, theme, formatNumber(value), x + 14, y + 42, theme.pixel ? 30 : 40, c.stats[i], 800, 104, true);
    writeText(ctx, theme, label, x + 14, y + 80, theme.pixel ? 14 : 18, c.muted, 600, 104);
  });

  // Les consoles, en pastilles (les plus fournies d'abord)
  let cx = 60;
  let cy = 392;
  for (const console_ of d.consoles.slice(0, 8)) {
    const text = `${console_.name} · ${formatNumber(console_.count)}`;
    const w = textWidth(ctx, theme, text, theme.pixel ? 16 : 20, 600) + 28;
    if (cx + w > 600) { cx = 60; cy += 46; }
    if (cy > 440) break;
    if (theme.chip) theme.chip(ctx, cx, cy - 18, w, 36);
    else {
      rounded(ctx, cx, cy - 18, w, 36, 18);
      ctx.fillStyle = c.chipBg;
      ctx.fill();
    }
    writeText(ctx, theme, text, cx + 14, cy, theme.pixel ? 16 : 20, c.chipText, 600);
    cx += w + 10;
  }

  // Les trophées, depuis quand, et l'adresse de la page
  writeText(ctx, theme, `★ ${tr('{0} / {1} trophées', d.trophies, d.trophiesTotal)}`, 60, 500, 22, c.trophy, 700);
  writeText(ctx, theme, tr('Membre depuis {0}', d.memberSince), 60, 536, theme.pixel ? 16 : 19, c.muted, 500, 540);
  writeText(ctx, theme, d.url.replace(/^https?:\/\//, ''), 60, 572, theme.pixel ? 16 : 20, c.url, 600, 540);

  // Les jaquettes
  const covers = (await Promise.all(d.covers.slice(0, 9).map(loadImage))).filter((i): i is Img => Boolean(i));
  if (theme.covers === 'shelves') coverShelves(ctx, theme, covers, rand);
  else if (theme.covers === 'polaroids') coverPolaroids(ctx, theme, covers, rand);
  else if (theme.covers === 'floor') coverFloor(ctx, theme, covers, rand);
  else coverGrid(ctx, theme, covers, rand);
  ctx.restore();

  theme.overlay?.(ctx, rand);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(tr('Image impossible à créer.')))), 'image/png'));
}

function savedTheme(): string {
  try {
    return localStorage.getItem(THEME_KEY) ?? CARD_THEMES[0].id;
  } catch {
    return CARD_THEMES[0].id;
  }
}

// Le bouton et sa fenêtre : la carte dans le design choisi, les autres designs en
// vignettes, « Télécharger » et, sur téléphone, « Partager »
export function ShareCardButton({ data, label }: { data: () => CardData; label?: string }) {
  const [open, setOpen] = useState(false);
  const [themeId, setThemeId] = useState(savedTheme);
  const [cards, setCards] = useState<Record<string, { url: string; file: File }>>({});
  const [error, setError] = useState('');
  const snapshot = useRef<CardData | null>(null);
  // Jaquettes choisies (clés des jeux) ; null : les premières de la collection, d'office
  const [picked, setPicked] = useState<string[] | null>(null);
  const [choices, setChoices] = useState<CoverChoice[]>([]);

  function openCard() {
    const d = data();
    snapshot.current = d;
    setChoices(d.choices ?? []);
    setPicked(d.choices ? savedCovers(d.username) : null);
    setOpen(true);
  }

  // À l'ouverture (et après un choix de jaquettes) : le design choisi d'abord, puis les autres
  // pour les vignettes ; un petit délai évite de tout redessiner à chaque clic du sélecteur
  useEffect(() => {
    if (!open || !snapshot.current) return;
    let active = true;
    const urls: string[] = [];
    const base = snapshot.current;
    const chosen = (picked ?? []).map((k) => base.choices?.find((c) => c.key === k)?.url).filter((u): u is string => Boolean(u));
    const d = chosen.length > 0 ? { ...base, covers: chosen } : base;
    setError('');
    const order = [...CARD_THEMES].sort((a, b) => Number(b.id === themeId) - Number(a.id === themeId));
    const timer = setTimeout(async () => {
      if (active) setCards({});
      for (const theme of order) {
        try {
          const blob = await drawCard(d, theme);
          if (!active) return;
          const url = URL.createObjectURL(blob);
          urls.push(url);
          setCards((all) => ({ ...all, [theme.id]: { url, file: new File([blob], `carte-memoire-${d.username}-${theme.id}.png`, { type: 'image/png' }) } }));
        } catch (e) {
          if (active && theme.id === themeId) setError(e instanceof Error ? e.message : String(e));
        }
      }
    }, picked === null ? 0 : 350);
    return () => { active = false; clearTimeout(timer); urls.forEach((u) => URL.revokeObjectURL(u)); };
    // data() est lu à l'ouverture de la fenêtre ; changer de design ne redessine rien
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, picked]);

  function choose(id: string) {
    setThemeId(id);
    try { localStorage.setItem(THEME_KEY, id); } catch { /* préférence non gardée */ }
  }

  // Le choix est gardé sur l'appareil, pour ce pseudo (rien n'est envoyé)
  useEffect(() => {
    const username = snapshot.current?.username;
    if (!open || !username || !snapshot.current?.choices) return;
    try {
      if (picked) localStorage.setItem(coversKey(username), JSON.stringify(picked));
      else localStorage.removeItem(coversKey(username));
    } catch { /* préférence non gardée */ }
  }, [open, picked]);
  function toggleCover(key: string) {
    setPicked((before) => {
      const now = before ?? [];
      const next = now.includes(key) ? now.filter((k) => k !== key) : now.length < MAX_COVERS ? [...now, key] : now;
      return next.length > 0 ? next : null;
    });
  }

  const card = cards[themeId];
  const canShareFile = Boolean(card && navigator.canShare?.({ files: [card.file] }));
  async function shareFile() {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file], title: tr('Ma collection · Carte Mémoire') });
    } catch { /* partage annulé */ }
  }

  return (
    <>
      <button type="button" className="button" onClick={openCard}>{label ?? tr('Image à partager')}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={tr('Ta carte de collection')} wide>
        <div className="share-card">
          {card ? <img src={card.url} alt={tr('Carte de la collection : chiffres, consoles, trophées et jaquettes')} className="share-card-preview" />
            : error ? <p className="error">{error}</p>
              : <div className="share-card-preview is-loading" aria-busy="true">{tr('Dessin de la carte…')}</div>}
          <div className="share-card-themes" role="radiogroup" aria-label={tr('Design de la carte')}>
            {CARD_THEMES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={t.id === themeId}
                className={t.id === themeId ? 'share-card-theme is-active' : 'share-card-theme'} onClick={() => choose(t.id)}>
                {cards[t.id] ? <img src={cards[t.id].url} alt="" /> : <span className="share-card-theme-wait" />}
                <span>{t.name()}</span>
              </button>
            ))}
          </div>
          {choices.length > 1 && (
            <details className="share-card-picker">
              <summary>{picked ? tr('Jaquettes choisies : {0} sur {1}', picked.length, MAX_COVERS) : tr('Choisir les jaquettes (jusqu’à {0})', MAX_COVERS)}</summary>
              <p className="muted small">
                {tr('Touche une jaquette pour la mettre sur la carte, dans l’ordre de tes choix ; touche-la à nouveau pour la retirer.')}
                {picked && <> <button type="button" className="link-button" onClick={() => setPicked(null)}>{tr('Revenir aux jaquettes automatiques')}</button></>}
              </p>
              <div className="share-card-covers">
                {choices.map((c) => {
                  const rank = picked?.indexOf(c.key) ?? -1;
                  const full = (picked?.length ?? 0) >= MAX_COVERS && rank < 0;
                  return (
                    <button key={c.key} type="button" aria-pressed={rank >= 0} disabled={full} title={c.title}
                      className={rank >= 0 ? 'share-card-cover is-picked' : 'share-card-cover'} onClick={() => toggleCover(c.key)}>
                      <img src={c.thumb} alt={c.title} loading="lazy" decoding="async" onError={(e) => { if (e.currentTarget.src !== c.url) e.currentTarget.src = c.url; }} />
                      {rank >= 0 && <span className="share-card-cover-rank">{rank + 1}</span>}
                    </button>
                  );
                })}
              </div>
            </details>
          )}
          <p className="muted small">{tr('Une image à poster sur Discord, un forum ou un réseau social, avec l’adresse de ta page. Elle est dessinée sur ton appareil.')}</p>
          {card && (
            <div className="actions">
              <a className="button button-primary" href={card.url} download={card.file.name}>{tr('Télécharger l’image')}</a>
              {canShareFile && <button type="button" className="button" onClick={shareFile}>{tr('Partager')}</button>}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
