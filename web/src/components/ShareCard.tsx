import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Dialog } from './Dialog';
import { CARD_FONTS, CARD_THEMES, designFontName, loadCardFonts, rounded, styledTheme, symbols, textWidth, themeById, writeText, type CardTheme, type Ctx, type Rand } from './cardThemes';
import { formatNumber } from '../lib/format';
import { tr } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { ACCENT_IDS, ACCENTS, cardStyleValue, cleanCardStyle, DEFAULT_CARD_STYLE, MAX_COVERS, sameCardStyle, type AccentId, type CardFontId, type CardStyle } from '../lib/cardStyle';

// La carte d'une collection, en image (1200 × 630, le format des aperçus de liens) : à poster
// sur Discord, un forum, un réseau social. Le pseudo, les chiffres, les consoles, les
// trophées, des jaquettes et l'adresse de la page, dans le design, la police et la couleur
// choisis (cardThemes.ts). Dessinée dans le navigateur : seuls les choix du membre sont
// enregistrés avec son compte (profile.card_style).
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
  // Les jaquettes de la collection, une par jeu : celles choisies par le membre (son style
  // enregistré) remplacent `covers`, celles d'office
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
    theme.cover(ctx, img, x, y, w, h, i, rand, theme);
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
    row.forEach(([img, x0, w], i) => theme.cover(ctx, img, x0 + shift, base - height, w, height, i, rand, theme));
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
      theme.cover(ctx, img, x, base - height, w, height, first + i, rand, theme);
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
// `scale` : 1 pour l'image à partager, moins pour les vignettes des designs
export async function drawCard(d: CardData, theme: CardTheme, scale = 1): Promise<Blob> {
  await loadCardFonts();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  const rand = seeded(`${d.username}-${theme.id}`);
  const c = theme.colors;
  const t = theme;

  // Une carte, pas une affiche : les coins arrondis (transparents autour)
  ctx.beginPath();
  ctx.roundRect(0, 0, W, H, 34);
  ctx.clip();
  t.background(ctx, rand);

  // La mise en page, réduite à la place prévue par le design (écran, étiquette…)
  ctx.save();
  if (t.content) {
    const s = Math.min(t.content.w / W, t.content.h / H);
    ctx.translate(t.content.x + (t.content.w - W * s) / 2, t.content.y + (t.content.h - H * s) / 2);
    ctx.scale(s, s);
  }

  // En-tête : le logo et le nom du site
  if (t.logo) t.logo(ctx, t);
  else {
    symbols(ctx, 60, 52, 22);
    writeText(ctx, t, 'Carte Mémoire', 186, 64, 24, c.brand, { weight: 700, max: 400, title: true });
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
  writeText(ctx, t, tr('La collection de'), titleX, 140, 22, c.label, { max: 560 - titleX });
  const nameSize = t.pixel ? 40 : 56;
  const nameMax = 600 - titleX;
  const nameWidth = Math.min(textWidth(ctx, t, d.username, nameSize, 800, true), nameMax);
  ctx.save();
  ctx.fillStyle = c.name;
  t.nameStyle?.(ctx, titleX, 186, nameWidth);
  writeText(ctx, t, d.username, titleX, 186, nameSize, ctx.fillStyle as string | CanvasGradient, { weight: 800, max: nameMax, title: true, min: 0.3 });
  ctx.restore();

  // Les chiffres : quatre cases (un libellé court quand le long ne tient pas)
  const stats: [string[], number][] = [
    [[tr('jeu{0?x}', d.ownedGames > 1)], d.ownedGames],
    [[tr('exemplaire{0?s}', d.copies > 1), tr('exempl.')], d.copies],
    [[tr('complet{0?s}', d.complete > 1)], d.complete],
    [[tr('sous blister'), tr('blister')], d.sealed],
  ];
  stats.forEach(([label, value], i) => {
    const x = 60 + i * 140;
    const y = 240;
    t.box(ctx, x, y, 128, 104, i, rand, t);
    writeText(ctx, t, formatNumber(value), x + 14, y + 42, t.pixel ? 30 : 40, c.stats[i], { weight: 800, max: 104, title: true, min: 0.5 });
    writeText(ctx, t, label, x + 14, y + 80, t.pixel ? 14 : 18, c.muted, { weight: 600, max: 104 });
  });

  // Les consoles, en pastilles (les plus fournies d'abord), sur deux lignes au plus
  const chipSize = t.pixel ? 16 : 20;
  let cx = 60;
  let cy = 392;
  for (const console_ of d.consoles.slice(0, 8)) {
    const text = `${console_.name} · ${formatNumber(console_.count)}`;
    const w = Math.min(textWidth(ctx, t, text, chipSize, 600) + 28, 540);
    if (cx + w > 600) { cx = 60; cy += 46; }
    if (cy > 440) break;
    if (t.chip) t.chip(ctx, cx, cy - 18, w, 36);
    else {
      rounded(ctx, cx, cy - 18, w, 36, 18);
      ctx.fillStyle = c.chipBg;
      ctx.fill();
    }
    writeText(ctx, t, text, cx + 14, cy, chipSize, c.chipText, { weight: 600, max: w - 28 });
    cx += w + 10;
  }

  // Les trophées, depuis quand, et l'adresse de la page
  writeText(ctx, t, `★ ${tr('{0} / {1} trophées', d.trophies, d.trophiesTotal)}`, 60, 500, 22, c.trophy, { weight: 700, max: 540 });
  writeText(ctx, t, tr('Membre depuis {0}', d.memberSince), 60, 536, t.pixel ? 16 : 19, c.muted, { max: 540 });
  writeText(ctx, t, d.url.replace(/^https?:\/\//, ''), 60, 572, t.pixel ? 16 : 20, c.url, { weight: 600, max: 540, min: 0.5 });

  // Les jaquettes
  const covers = (await Promise.all(d.covers.slice(0, MAX_COVERS).map(loadImage))).filter((i): i is Img => Boolean(i));
  if (t.covers === 'shelves') coverShelves(ctx, t, covers, rand);
  else if (t.covers === 'polaroids') coverPolaroids(ctx, t, covers, rand);
  else if (t.covers === 'floor') coverFloor(ctx, t, covers, rand);
  else coverGrid(ctx, t, covers, rand);
  ctx.restore();

  t.overlay?.(ctx, rand);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error(tr('Image impossible à créer.')))), 'image/png'));
}

// Les jaquettes choisies par le membre (sinon celles d'office)
export function withCovers(d: CardData, keys: string[] | null): CardData {
  if (!keys || !d.choices) return d;
  const urls = keys.map((k) => d.choices?.find((c) => c.key === k)?.url).filter((u): u is string => Boolean(u));
  return urls.length > 0 ? { ...d, covers: urls } : d;
}

// ------------------------------------------------------------------ le style gardé
const THEME_IDS = CARD_THEMES.map((t) => t.id);
const THUMB_SCALE = 0.3;

// Le style lu et enregistré avec le compte (remplaçable pour la page d'essai)
export interface CardStyleStore {
  load: (username: string) => Promise<unknown>;
  save: (username: string, value: object) => Promise<boolean>;
}
const accountStore: CardStyleStore = {
  async load(username) {
    const { data, error } = await supabase.from('profile').select('card_style').eq('username', username).maybeSingle();
    if (error) throw error;
    return data?.card_style ?? null;
  },
  // Vrai si le profil a bien changé (sans la colonne, base pas encore à jour : faux)
  async save(username, value) {
    const { data, error } = await supabase.from('profile').update({ card_style: value }).eq('username', username).select('id');
    return !error && (data?.length ?? 0) > 0;
  },
};

// Sur l'appareil aussi : affichée tout de suite, et ses jaquettes quand la collection est
// privée (la base ne les garde pas). Avant : le design pour tout l'appareil, les jaquettes par pseudo.
const styleKey = (username: string) => `carte-memoire:carte-style:${username}`;
function deviceStyle(username: string): CardStyle | null {
  try {
    const kept = cleanCardStyle(JSON.parse(localStorage.getItem(styleKey(username)) ?? 'null'), THEME_IDS);
    if (kept) return kept;
    const theme = localStorage.getItem('carte-memoire:carte-design');
    const covers = JSON.parse(localStorage.getItem(`carte-memoire:carte-jaquettes:${username}`) ?? 'null');
    return theme || covers ? cleanCardStyle({ theme, covers }, THEME_IDS) : null;
  } catch {
    return null;
  }
}
function keepOnDevice(username: string, style: CardStyle) {
  try {
    localStorage.setItem(styleKey(username), JSON.stringify(cardStyleValue(style)));
    localStorage.removeItem('carte-memoire:carte-design');
    localStorage.removeItem(`carte-memoire:carte-jaquettes:${username}`);
  } catch { /* stockage indisponible */ }
}

const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ------------------------------------------------------------------ la fenêtre
// Un aperçu de police : le pseudo, écrit comme sur la carte, sur le fond du design
function FontSample({ themeId, font, accent, text }: { themeId: string; font: CardFontId; accent: AccentId | null; text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    loadCardFonts().then(() => {
      const canvas = ref.current;
      if (!active || !canvas) return;
      const w = 220;
      const h = 44;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      const ctx = canvas.getContext('2d')!;
      ctx.scale(ratio, ratio);
      const t = styledTheme(themeById(themeId), { font, accent });
      ctx.fillStyle = t.paper;
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.fillStyle = t.colors.name;
      t.nameStyle?.(ctx, 12, 22, Math.min(textWidth(ctx, t, text, 26, 800, true), w - 24));
      writeText(ctx, t, text, 12, 22, 26, ctx.fillStyle as string | CanvasGradient, { weight: 800, max: w - 24, title: true, min: 0.5 });
      ctx.restore();
    });
    return () => { active = false; };
  }, [themeId, font, accent, text]);
  return <canvas ref={ref} className="card-maker-font-sample" aria-hidden="true" />;
}

type Tab = 'design' | 'font' | 'color' | 'covers';
type SaveState = 'idle' | 'saving' | 'account' | 'device';
interface Drawn { url: string; file: File }

// Le bouton et sa fenêtre : l'aperçu en grand, les réglages en quatre étapes (design, police,
// couleur, jaquettes), « Enregistrer » (le membre, pour sa carte), « Télécharger » et, sur
// téléphone, « Partager ». Un visiteur voit la carte telle que le membre l'a enregistrée ; il
// peut essayer d'autres designs pour son image, sans rien enregistrer.
export function ShareCardButton({ data, label, owner = false, store = accountStore }: {
  data: () => CardData; label?: string; owner?: boolean; store?: CardStyleStore;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState<CardData | null>(null);
  const [style, setStyle] = useState<CardStyle>(DEFAULT_CARD_STYLE);
  const [saved, setSaved] = useState<CardStyle>(DEFAULT_CARD_STYLE);
  const [ready, setReady] = useState(false);
  const loadedFor = useRef<string | null>(null);
  const [tab, setTab] = useState<Tab>('design');
  const [preview, setPreview] = useState<Drawn | null>(null);
  const previewUrl = useRef<string | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState('');
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const thumbUrls = useRef<Record<string, string>>({});
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [query, setQuery] = useState('');

  async function openCard() {
    const d = data();
    setBase(d);
    setOpen(true);
    setError('');
    // Rouverte : les choix en cours restent (enregistrés ou non)
    if (loadedFor.current === d.username) return;
    setReady(false);
    let start = owner ? deviceStyle(d.username) : null;
    try {
      const raw = await Promise.race([store.load(d.username), new Promise((resolve) => setTimeout(() => resolve(undefined), 3000))]);
      const kept = cleanCardStyle(raw, THEME_IDS);
      // Collection privée : la base ne garde pas les jaquettes, l'appareil si
      if (kept) start = { ...kept, covers: kept.covers ?? (owner ? start?.covers ?? null : null) };
    } catch { /* hors ligne : le style gardé sur l'appareil */ }
    const s = start ?? DEFAULT_CARD_STYLE;
    loadedFor.current = d.username;
    setStyle(s);
    setSaved(s);
    setSaveState('idle');
    setReady(true);
  }

  const designTheme = themeById(style.theme);
  const theme = useMemo(() => styledTheme(themeById(style.theme), { font: style.font, accent: style.accent }), [style.theme, style.font, style.accent]);
  const look = useMemo(() => ({ font: style.font, accent: style.accent }), [style.font, style.accent]);
  const card = useMemo(() => (base ? withCovers(base, style.covers) : null), [base, style.covers]);

  // L'aperçu en grand, redessiné à chaque choix
  useEffect(() => {
    if (!open || !ready || !card) return;
    let active = true;
    setDrawing(true);
    const timer = setTimeout(async () => {
      try {
        const blob = await drawCard(card, theme);
        if (!active) return;
        const url = URL.createObjectURL(blob);
        if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
        previewUrl.current = url;
        setPreview({ url, file: new File([blob], `carte-memoire-${card.username}-${theme.id}.png`, { type: 'image/png' }) });
        setError('');
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setDrawing(false);
      }
    }, 80);
    return () => { active = false; clearTimeout(timer); };
  }, [open, ready, card, theme]);

  // Les vignettes des designs, avec la police, la couleur et les jaquettes choisies
  useEffect(() => {
    if (!open || !ready || !card) return;
    let active = true;
    const timer = setTimeout(async () => {
      for (const t of CARD_THEMES) {
        const blob = await drawCard(card, styledTheme(t, look), THUMB_SCALE).catch(() => null);
        if (!active) return;
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        const old = thumbUrls.current[t.id];
        thumbUrls.current = { ...thumbUrls.current, [t.id]: url };
        setThumbs(thumbUrls.current);
        if (old) setTimeout(() => URL.revokeObjectURL(old), 1000);
      }
    }, 450);
    return () => { active = false; clearTimeout(timer); };
  }, [open, ready, card, look]);

  // Fenêtre fermée : les images dessinées sont libérées
  useEffect(() => {
    if (open) return;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    Object.values(thumbUrls.current).forEach((u) => URL.revokeObjectURL(u));
    previewUrl.current = null;
    thumbUrls.current = {};
    setPreview(null);
    setThumbs({});
  }, [open]);

  function update(change: Partial<CardStyle>) {
    setStyle((s) => ({ ...s, ...change }));
    if (saveState !== 'saving') setSaveState('idle');
  }
  function toggleCover(key: string) {
    setStyle((s) => {
      const now = s.covers ?? [];
      const next = now.includes(key) ? now.filter((k) => k !== key) : now.length < MAX_COVERS ? [...now, key] : now;
      return { ...s, covers: next.length > 0 ? next : null };
    });
    if (saveState !== 'saving') setSaveState('idle');
  }

  const dirty = owner && !sameCardStyle(style, saved);
  async function save() {
    if (!base) return;
    const s = style;
    setSaveState('saving');
    keepOnDevice(base.username, s);
    const ok = await store.save(base.username, cardStyleValue(s)).catch(() => false);
    setSaved(s);
    setSaveState(ok ? 'account' : 'device');
  }

  const choices = base?.choices ?? [];
  const pickCovers = owner && choices.length > 1;
  const current = tab === 'covers' && !pickCovers ? 'design' : tab;
  const fontChoice = CARD_FONTS.find((f) => f.id === style.font) ?? CARD_FONTS[0];
  const accentName = (id: AccentId) => (id === 'neutre' ? (designTheme.light ? tr('Noir') : tr('Blanc')) : ACCENTS[id].name());
  const tabs: { id: Tab; label: string; value: string }[] = [
    { id: 'design', label: tr('Design'), value: designTheme.name() },
    { id: 'font', label: tr('Police'), value: style.font === 'design' ? designFontName(designTheme, true) : fontChoice.name() },
    { id: 'color', label: tr('Couleur'), value: style.accent && !designTheme.fixedColors ? accentName(style.accent) : tr('Du design') },
    ...(pickCovers ? [{ id: 'covers' as Tab, label: tr('Jaquettes'), value: style.covers ? tr('{0} sur {1}', style.covers.length, MAX_COVERS) : tr('Automatiques') }] : []),
  ];
  function tabKeys(e: KeyboardEvent<HTMLButtonElement>) {
    const i = tabs.findIndex((t) => t.id === current);
    const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    setTab(target.id);
    document.getElementById(`${uid}-tab-${target.id}`)?.focus();
  }

  const canShareFile = Boolean(preview && !drawing && navigator.canShare?.({ files: [preview.file] }));
  async function shareFile() {
    if (!preview) return;
    try {
      await navigator.share({ files: [preview.file], title: tr('Ma collection · Carte Mémoire') });
    } catch { /* partage annulé */ }
  }

  // L'aperçu des polices : le pseudo, s'il est court (sinon il serait trop petit pour juger)
  const sample = base && base.username.length <= 14 ? base.username : tr('Ma collection');
  const found = query.trim() ? choices.filter((c) => plain(c.title).includes(plain(query.trim()))) : choices;
  const status = saveState === 'saving' ? tr('Enregistrement…')
    : dirty ? tr('Modifications non enregistrées')
      : saveState === 'account' ? tr('Enregistrée sur ton compte : tu la retrouveras sur tous tes appareils.')
        : saveState === 'device' ? tr('Enregistrée sur cet appareil seulement : ton compte n’a pas pu être mis à jour.')
          : owner ? tr('Ta carte telle qu’elle est enregistrée.') : '';

  return (
    <>
      <button type="button" className="button" onClick={openCard}>{label ?? tr('Image à partager')}</button>
      <Dialog open={open} onClose={() => setOpen(false)} title={owner ? tr('Ta carte de collection') : tr('La carte de {0}', base?.username ?? '')} className="dialog-card">
        <div className="card-maker">
          <div className="card-maker-stage">
            <div className={drawing && preview ? 'card-maker-preview is-drawing' : 'card-maker-preview'}>
              {preview ? <img src={preview.url} alt={tr('Aperçu de la carte : chiffres, consoles, trophées et jaquettes, design {0}', designTheme.name())} />
                : error ? <p className="error">{error}</p>
                  : <div className="card-maker-wait" aria-busy="true">{tr('Dessin de la carte…')}</div>}
            </div>
          </div>

          <div className="card-maker-side">
            <div className={`card-maker-tabs is-${tabs.length}`} role="tablist" aria-label={tr('Réglages de la carte')}>
              {tabs.map((t, i) => (
                <button key={t.id} type="button" role="tab" id={`${uid}-tab-${t.id}`} aria-selected={current === t.id} aria-controls={`${uid}-panel`}
                  tabIndex={current === t.id ? 0 : -1} className={current === t.id ? 'card-maker-tab is-active' : 'card-maker-tab'}
                  onClick={() => setTab(t.id)} onKeyDown={tabKeys}>
                  <span className="card-maker-tab-label"><span className="card-maker-step" aria-hidden="true">{i + 1}</span>{t.label}</span>
                  <span className="card-maker-tab-value">{t.value}</span>
                </button>
              ))}
            </div>

            <div className="card-maker-panel" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${current}`}>
              {current === 'design' && (
                <div className="card-maker-designs" role="radiogroup" aria-label={tr('Design de la carte')}>
                  {CARD_THEMES.map((t) => {
                    const on = t.id === style.theme;
                    return (
                      <button key={t.id} type="button" role="radio" aria-checked={on} className={on ? 'card-maker-choice card-maker-design is-active' : 'card-maker-choice card-maker-design'}
                        onClick={() => update({ theme: t.id })}>
                        <span className="card-maker-design-image">
                          {thumbs[t.id] ? <img src={thumbs[t.id]} alt="" /> : <span className="card-maker-design-wait" />}
                          {on && <span className="card-maker-check" aria-hidden="true">✓</span>}
                        </span>
                        <span className="card-maker-design-name">{t.name()}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {current === 'font' && (
                <div className="card-maker-fonts" role="radiogroup" aria-label={tr('Police de la carte')}>
                  {CARD_FONTS.map((f) => {
                    const on = f.id === style.font;
                    return (
                      <button key={f.id} type="button" role="radio" aria-checked={on} className={on ? 'card-maker-choice card-maker-font is-active' : 'card-maker-choice card-maker-font'}
                        onClick={() => update({ font: f.id })}>
                        <FontSample themeId={style.theme} font={f.id} accent={style.accent} text={sample} />
                        <span className="card-maker-font-text">
                          <strong>{f.name()}</strong>
                          <span>{f.id === 'design' ? designFontName(designTheme) : f.hint()}</span>
                        </span>
                        <span className="card-maker-radio" aria-hidden="true">{on ? '✓' : ''}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {current === 'color' && (
                <>
                  <p className="muted small">{designTheme.fixedColors
                    ? tr('Le design « {0} » garde ses couleurs d’origine.', designTheme.name())
                    : tr('La couleur du pseudo et des chiffres.')}</p>
                  <div className="card-maker-colors" role="radiogroup" aria-label={tr('Couleur du pseudo et des chiffres')}>
                    <button type="button" role="radio" aria-checked={style.accent === null || Boolean(designTheme.fixedColors)}
                      className={style.accent === null || designTheme.fixedColors ? 'card-maker-choice card-maker-color is-active' : 'card-maker-choice card-maker-color'}
                      onClick={() => update({ accent: null })}>
                      <span className="card-maker-swatch" style={{ background: `conic-gradient(${[...designTheme.colors.stats, designTheme.colors.name, designTheme.colors.stats[0]].join(', ')})` }}>
                        {(style.accent === null || designTheme.fixedColors) && <span aria-hidden="true">✓</span>}
                      </span>
                      <span>{tr('Celles du design')}</span>
                    </button>
                    {ACCENT_IDS.map((id) => {
                      const on = style.accent === id && !designTheme.fixedColors;
                      const color = designTheme.light ? ACCENTS[id].deep : ACCENTS[id].bright;
                      return (
                        <button key={id} type="button" role="radio" aria-checked={on} disabled={designTheme.fixedColors}
                          className={on ? 'card-maker-choice card-maker-color is-active' : 'card-maker-choice card-maker-color'} onClick={() => update({ accent: id })}>
                          <span className="card-maker-swatch" style={{ background: color, color: designTheme.light ? '#fff' : '#111' }}>{on && <span aria-hidden="true">✓</span>}</span>
                          <span>{accentName(id)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {current === 'covers' && (
                <>
                  <p className="muted small">
                    {style.covers ? tr('{0} jaquette{1?s} choisie{1?s} sur {2}, dans l’ordre de tes choix.', style.covers.length, style.covers.length > 1, MAX_COVERS)
                      : tr('Automatiques : les premières de ta collection. Touche une jaquette pour choisir les tiennes (jusqu’à {0}).', MAX_COVERS)}
                    {style.covers && <> <button type="button" className="link-button" onClick={() => update({ covers: null })}>{tr('Revenir aux jaquettes automatiques')}</button></>}
                  </p>
                  {choices.length > 18 && (
                    <input type="search" className="card-maker-search" value={query} onChange={(e) => setQuery(e.target.value)}
                      placeholder={tr('Chercher un jeu')} aria-label={tr('Chercher un jeu de ta collection')} />
                  )}
                  <div className="card-maker-covers">
                    {found.map((c) => {
                      const rank = style.covers?.indexOf(c.key) ?? -1;
                      const full = (style.covers?.length ?? 0) >= MAX_COVERS && rank < 0;
                      return (
                        <button key={c.key} type="button" aria-pressed={rank >= 0} disabled={full} title={c.title}
                          className={rank >= 0 ? 'card-maker-cover is-picked' : 'card-maker-cover'} onClick={() => toggleCover(c.key)}>
                          <img src={c.thumb} alt={c.title} loading="lazy" decoding="async" onError={(e) => { if (e.currentTarget.src !== c.url) e.currentTarget.src = c.url; }} />
                          {rank >= 0 && <span className="card-maker-cover-rank">{rank + 1}</span>}
                        </button>
                      );
                    })}
                    {found.length === 0 && <p className="muted small">{tr('Aucun jeu ne correspond.')}</p>}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="card-maker-foot">
            {status && <p className={dirty ? 'card-maker-status is-dirty' : saveState === 'account' ? 'card-maker-status is-saved' : 'card-maker-status'} role="status">{status}</p>}
            <div className="card-maker-actions">
              {owner && (
                <button type="button" className={dirty ? 'button button-primary' : 'button'} onClick={save} disabled={!dirty || saveState === 'saving'}>
                  {dirty || saveState === 'saving' ? tr('Enregistrer') : tr('Enregistrée ✓')}
                </button>
              )}
              {preview && !drawing
                ? <a className={dirty ? 'button' : 'button button-primary'} href={preview.url} download={preview.file.name}>
                  <span className="label-long">{tr('Télécharger l’image')}</span><span className="label-short">{tr('Télécharger')}</span>
                </a>
                : <button type="button" className={dirty ? 'button' : 'button button-primary'} disabled>
                  <span className="label-long">{tr('Télécharger l’image')}</span><span className="label-short">{tr('Télécharger')}</span>
                </button>}
              {canShareFile && <button type="button" className="button" onClick={shareFile}>{tr('Partager…')}</button>}
              {dirty && saveState !== 'saving' && <button type="button" className="link-button card-maker-undo" onClick={() => setStyle(saved)}>{tr('Annuler les changements')}</button>}
            </div>
            <p className="muted small card-maker-note">{tr('Une image à poster sur Discord, un forum ou un réseau social, avec l’adresse de ta page. Elle est dessinée sur ton appareil.')}</p>
          </div>
        </div>
      </Dialog>
    </>
  );
}
