// Les designs de la carte de collection (ShareCard.tsx) : chacun dessine son décor, ses
// cases, ses jaquettes et ses textes ; la mise en page (pseudo, chiffres, consoles,
// trophées, adresse, jaquettes) est la même pour tous. Décors dessinés pour le site, sans
// logo ni personnage d'un jeu ou d'une marque.
import { drawPixelText, pixelSupports, pixelText, pixelWidth } from '../lib/pixelFont';
import { tr } from '../lib/i18n';
import { ACCENTS, type CardFontId, type CardStyle } from '../lib/cardStyle';

export type Ctx = CanvasRenderingContext2D;
export type Rand = () => number;

export interface CardTheme {
  id: string;
  name: () => string;
  // La couleur derrière les textes (pour l'aperçu des polices et la vérification des contrastes)
  paper: string;
  light?: boolean; // fond clair : textes foncés, couleur au choix dans sa version foncée
  fixedColors?: boolean; // le design garde ses couleurs (écran en quatre teintes…)
  // La couleur au choix, à la façon du design (sinon : le pseudo et les chiffres)
  withAccent?: (t: CardTheme, bright: string, deep: string) => Partial<CardTheme>;
  // Où va la mise en page de 1200 × 630 (réduite) : l'écran, l'étiquette… ; sinon toute la carte
  content?: { x: number; y: number; w: number; h: number };
  pixel?: boolean; // textes en police pixel
  font?: string; // police des textes (sinon celle du site)
  titleFont?: string; // police du pseudo, des chiffres et du logo (sinon `font`)
  fontScale?: number; // police qui paraît petite à taille égale (VT323) : on l'agrandit
  textShadow?: string; // une ombre derrière chaque texte, pour le lire sur un fond chargé
  colors: {
    brand: string; label: string; name: string; muted: string; stats: [string, string, string, string];
    chipBg: string; chipText: string; trophy: string; url: string;
  };
  background: (ctx: Ctx, rand: Rand) => void;
  overlay?: (ctx: Ctx, rand: Rand) => void;
  // Le pseudo : un dégradé, un halo… (avant de l'écrire)
  nameStyle?: (ctx: Ctx, x: number, y: number, w: number) => void;
  // Une case de chiffre (x, y, largeur, hauteur, rang 0-3) ; `t` : le design avec la police
  // et la couleur choisies
  box: (ctx: Ctx, x: number, y: number, w: number, h: number, i: number, rand: Rand, t: CardTheme) => void;
  chip?: (ctx: Ctx, x: number, y: number, w: number, h: number) => void;
  // Une jaquette, dans sa place (x, y, w, h)
  cover: (ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number, i: number, rand: Rand, t: CardTheme) => void;
  // Disposition des jaquettes : grille, étagères en verre, photos éparpillées ou une rangée
  // posée au sol
  covers?: 'grid' | 'shelves' | 'polaroids' | 'floor';
  stickers?: string[]; // Fanzine : la couleur des autocollants
  logo?: (ctx: Ctx, t: CardTheme) => void;
}

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
export const SITE_FONT = FONT;

// Les polices des cartes (licence OFL, dans public/fonts avec leurs licences) : chargées
// seulement quand on ouvre la carte ; si elles manquent, la police de l'appareil prend le relais
const BUNGEE = `'CM Bungee', ${FONT}`;
const ORBITRON = `'CM Orbitron', ${FONT}`;
const PLAYFAIR = "'CM Playfair', Georgia, 'Times New Roman', serif";
const VT323 = "'CM VT323', ui-monospace, Consolas, 'Courier New', monospace";
const FONT_FILES: [string, string, string][] = [
  ['CM Bungee', 'Bungee.ttf', '400'], ['CM Orbitron', 'Orbitron.ttf', '400 900'],
  ['CM Playfair', 'PlayfairDisplay.ttf', '400 900'], ['CM VT323', 'VT323.ttf', '400'],
];

// Les polices au choix dans la fenêtre de la carte
export interface CardFont {
  id: CardFontId;
  name: () => string;
  hint: () => string;
  family?: string;
  scale?: number; // police qui paraît petite à taille égale : on l'agrandit
  pixel?: boolean;
}
export const CARD_FONTS: CardFont[] = [
  { id: 'design', name: () => tr('Celle du design'), hint: () => tr('choisie pour aller avec le décor') },
  { id: 'bungee', name: () => 'Bungee', hint: () => tr('enseigne, très grasse'), family: BUNGEE },
  { id: 'orbitron', name: () => 'Orbitron', hint: () => tr('futuriste'), family: ORBITRON },
  { id: 'playfair', name: () => 'Playfair Display', hint: () => tr('élégante, à empattements'), family: PLAYFAIR },
  { id: 'vt323', name: () => 'VT323', hint: () => tr('écran de terminal'), family: VT323, scale: 1.3 },
  { id: 'pixel', name: () => tr('Pixel'), hint: () => tr('jeux 8 bits, en capitales'), pixel: true },
  { id: 'system', name: () => tr('Celle de l’appareil'), hint: () => tr('simple et nette'), family: FONT },
];

// Le nom de la police d'un design (« Bungee + police de l'appareil » ; en bref : « Bungee »)
export function designFontName(theme: CardTheme, short = false): string {
  if (theme.pixel) return tr('Pixel');
  const name = (family?: string) => (!family || family === FONT ? tr('police de l’appareil') : CARD_FONTS.find((f) => f.family === family)?.name() ?? '');
  const title = name(theme.titleFont ?? theme.font);
  const body = name(theme.font);
  return title === body || short ? title : `${title} + ${body}`;
}

// Le design avec la police et la couleur choisies
export function styledTheme(theme: CardTheme, style: Pick<CardStyle, 'font' | 'accent'>): CardTheme {
  let t = theme;
  const font = CARD_FONTS.find((f) => f.id === style.font);
  if (font && font.id !== 'design') {
    t = { ...t, pixel: Boolean(font.pixel), font: font.family, titleFont: font.family, fontScale: font.scale ?? 1 };
  }
  const accent = style.accent ? ACCENTS[style.accent] : null;
  if (accent && !theme.fixedColors) {
    const { bright, deep } = accent;
    if (theme.withAccent) t = { ...t, ...theme.withAccent(t, bright, deep) };
    else {
      const color = theme.light ? deep : bright;
      t = {
        ...t,
        colors: { ...t.colors, name: color, stats: [color, color, color, color] },
        nameStyle: (ctx) => {
          ctx.fillStyle = color;
          if (!theme.light) { ctx.shadowColor = `${color}80`; ctx.shadowBlur = 20; }
        },
      };
    }
  }
  return t;
}

export function themeById(id: string): CardTheme {
  return CARD_THEMES.find((t) => t.id === id) ?? CARD_THEMES[0];
}

let fontsReady: Promise<void> | null = null;
export function loadCardFonts(): Promise<void> {
  fontsReady ??= Promise.all(FONT_FILES.map(async ([family, file, weight]) => {
    try {
      const face = new FontFace(family, `url(${import.meta.env.BASE_URL}fonts/${file})`, { weight });
      document.fonts.add(await face.load());
    } catch { /* police absente : celle de l'appareil */ }
  })).then(() => undefined);
  return fontsReady;
}

// ------------------------------------------------------------------ outils de dessin
export function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// Les quatre symboles de la manette, en traits (le logo du site)
export function symbols(ctx: Ctx, x: number, y: number, s: number, colors = ['#2fd6a6', '#ff6b7d', '#f4f4f3', '#ff86d9']) {
  ctx.save();
  ctx.lineWidth = s * 0.16;
  ctx.strokeStyle = colors[0];
  ctx.beginPath();
  ctx.moveTo(x + s / 2, y + s * 0.08); ctx.lineTo(x + s * 0.94, y + s * 0.86); ctx.lineTo(x + s * 0.06, y + s * 0.86); ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = colors[1];
  ctx.beginPath(); ctx.arc(x + s * 1.75, y + s / 2, s * 0.42, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = colors[2];
  ctx.beginPath();
  ctx.moveTo(x + s * 2.65, y + s * 0.12); ctx.lineTo(x + s * 3.35, y + s * 0.88);
  ctx.moveTo(x + s * 3.35, y + s * 0.12); ctx.lineTo(x + s * 2.65, y + s * 0.88);
  ctx.stroke();
  ctx.strokeStyle = colors[3];
  ctx.strokeRect(x + s * 3.95, y + s * 0.1, s * 0.8, s * 0.8);
  ctx.restore();
}

function shadowed(ctx: Ctx, draw: () => void, color = 'rgba(0, 0, 0, 0.6)', blur = 18, dy = 8) {
  ctx.save();
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = dy;
  draw();
  ctx.restore();
}

// Jaquette ordinaire : ombre portée, coins légèrement arrondis
function plainCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  shadowed(ctx, () => { rounded(ctx, x, y, w, h, 6); ctx.fillStyle = '#000'; ctx.fill(); });
  ctx.save();
  rounded(ctx, x, y, w, h, 6);
  ctx.clip();
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
}

// Jaquette sous film brillant : un reflet en biais et un liseré clair
function glossyCover(ctx: Ctx, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  plainCover(ctx, img, x, y, w, h);
  ctx.save();
  rounded(ctx, x, y, w, h, 6);
  ctx.clip();
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.28)'); g.addColorStop(0.35, 'rgba(255, 255, 255, 0.06)');
  g.addColorStop(0.36, 'rgba(255, 255, 255, 0)'); g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
  rounded(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

// Une image réduite puis agrandie sans flou : des gros pixels
function pixelate(img: HTMLImageElement, w: number, h: number, block: number): HTMLCanvasElement {
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(w / block));
  small.height = Math.max(1, Math.round(h / block));
  small.getContext('2d')!.drawImage(img, 0, 0, small.width, small.height);
  return small;
}

// Une image en quatre teintes (écran LCD), tramée pour garder le relief
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function fourTones(img: HTMLImageElement, w: number, h: number, block: number, palette: [number, number, number][]): HTMLCanvasElement {
  const c = pixelate(img, w, h, block);
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  const data = cx.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < data.data.length; i += 4) {
    const p = i / 4;
    const lum = (0.3 * data.data[i] + 0.59 * data.data[i + 1] + 0.11 * data.data[i + 2]) / 255;
    const t = (BAYER[(p % c.width) % 4 + ((Math.floor(p / c.width)) % 4) * 4] / 16 - 0.5) * 0.33;
    const level = Math.max(0, Math.min(3, Math.round((lum + t) * 3)));
    [data.data[i], data.data[i + 1], data.data[i + 2]] = palette[level];
  }
  cx.putImageData(data, 0, 0);
  return c;
}

function drawSharp(ctx: Ctx, source: CanvasImageSource, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(source, x, y, w, h);
  ctx.restore();
}

// Un cadre « en escalier », comme dans les vieux jeux : coins coupés d'un pixel
function steppedRect(ctx: Ctx, x: number, y: number, w: number, h: number, p: number, fill: string, border: string, inner?: string) {
  ctx.fillStyle = border;
  ctx.fillRect(x + p, y, w - 2 * p, h);
  ctx.fillRect(x, y + p, w, h - 2 * p);
  if (inner) {
    ctx.fillStyle = inner;
    ctx.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
  }
  ctx.fillStyle = fill;
  const q = inner ? 2 * p : p;
  ctx.fillRect(x + q, y + q, w - 2 * q, h - 2 * q);
}

function scanlines(ctx: Ctx, alpha: number, step = 3) {
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
  for (let y = 0; y < 630; y += step) ctx.fillRect(0, y, 1200, 1);
}

function vignette(ctx: Ctx, strength: number) {
  const g = ctx.createRadialGradient(600, 315, 250, 600, 315, 760);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, `rgba(0, 0, 0, ${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1200, 630);
}

function halo(ctx: Ctx, x: number, y: number, r: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1200, 630);
}

// ------------------------------------------------------------------ les designs
const classic: CardTheme = {
  id: 'classique',
  name: () => tr('Carte Mémoire'),
  paper: '#09090b',
  colors: {
    brand: '#f4f4f3', label: '#a3a3ab', name: '#f4f4f3', muted: '#a3a3ab', stats: ['#2fd6a6', '#f4f4f3', '#ff6b7d', '#ff86d9'],
    chipBg: 'rgba(255, 255, 255, 0.07)', chipText: '#f4f4f3', trophy: '#f1c75b', url: '#a3a3ab',
  },
  background: (ctx) => {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 1200, 630);
    halo(ctx, 120, 40, 560, 'rgba(47, 214, 166, 0.2)');
    halo(ctx, 1150, 640, 660, 'rgba(255, 134, 217, 0.17)');
    halo(ctx, 760, 120, 380, 'rgba(255, 107, 125, 0.08)');
    // Une trame de points discrète
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 12; x < 1200; x += 24) for (let y = 12; y < 630; y += 24) ctx.fillRect(x, y, 2, 2);
    // Les quatre symboles, immenses, en filigrane
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#2fd6a6';
    ctx.beginPath(); ctx.moveTo(470, 380); ctx.lineTo(720, 820); ctx.lineTo(220, 820); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#ff6b7d';
    ctx.beginPath(); ctx.arc(1120, 90, 150, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#ff86d9';
    ctx.strokeRect(-60, -80, 260, 260);
    ctx.restore();
  },
  nameStyle: (ctx, _x, y) => {
    const g = ctx.createLinearGradient(0, y - 30, 0, y + 30);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#bff6e6');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(47, 214, 166, 0.35)'; ctx.shadowBlur = 24;
  },
  box: (ctx, x, y, w, h, i, _rand, t) => {
    rounded(ctx, x, y, w, h, 16);
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.09)'); g.addColorStop(1, 'rgba(255, 255, 255, 0.03)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Un trait de la couleur du chiffre, en haut de la case
    ctx.fillStyle = t.colors.stats[i];
    rounded(ctx, x + 14, y + 8, 28, 4, 2);
    ctx.fill();
  },
  cover: (ctx, img, x, y, w, h) => glossyCover(ctx, img, x, y, w, h),
};

// 8 bits : ciel de nuit étoilé, fenêtres de dialogue, jaquettes en gros pixels
const NES_BLUE = '#2038ec';
const eightBit: CardTheme = {
  id: '8-bits',
  name: () => tr('8 bits'),
  paper: '#0c0c2c',
  pixel: true,
  textShadow: '#000',
  colors: {
    brand: '#fcfcfc', label: '#a4e4fc', name: '#fcfcfc', muted: '#bcbcbc', stats: ['#f8b800', '#58d854', '#f83800', '#3cbcfc'],
    chipBg: '#000', chipText: '#fcfcfc', trophy: '#f8b800', url: '#a4e4fc',
  },
  background: (ctx, rand) => {
    ctx.fillStyle = '#0c0c2c';
    ctx.fillRect(0, 0, 1200, 630);
    // Étoiles carrées, de trois tailles, autour du texte (jamais dessous)
    for (let i = 0; i < 220; i++) {
      const s = [3, 3, 3, 6, 9][Math.floor(rand() * 5)];
      const x = Math.floor(rand() * 400) * 3;
      const y = Math.floor(rand() * 200) * 3;
      if (x > 40 && x < 620 && y > 30 && y < 590) continue;
      ctx.fillStyle = ['#fcfcfc', '#a4e4fc', '#fcfc00'][Math.floor(rand() * 3)];
      ctx.fillRect(x, y, s, s);
    }
    // Une planète à anneau, dans le coin
    ctx.fillStyle = '#7c3cfc';
    for (let r = 0; r < 9; r++) ctx.fillRect(1110 - Math.round(Math.sqrt(81 - r * r)) * 6, 520 + r * 6, Math.round(Math.sqrt(81 - r * r)) * 12, 6);
    for (let r = 0; r < 9; r++) ctx.fillRect(1110 - Math.round(Math.sqrt(81 - r * r)) * 6, 520 - r * 6, Math.round(Math.sqrt(81 - r * r)) * 12, 6);
    // Un sol de briques en bas
    for (let x = 0; x < 1200; x += 30) {
      for (let row = 0; row < 2; row++) {
        const y = 600 + row * 15;
        const off = row % 2 ? 15 : 0;
        ctx.fillStyle = '#c84c0c';
        ctx.fillRect(x + off - 15, y, 28, 13);
        ctx.fillStyle = '#fc9838';
        ctx.fillRect(x + off - 15, y, 28, 3);
      }
    }
    // Le cadre de l'écran, en escalier
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(12, 12, 1176, 6); ctx.fillRect(12, 588, 1176, 6);
    ctx.fillRect(12, 12, 6, 582); ctx.fillRect(1182, 12, 6, 582);
  },
  box: (ctx, x, y, w, h) => steppedRect(ctx, x, y, w, h, 4, '#000', '#fcfcfc', NES_BLUE),
  chip: (ctx, x, y, w, h) => steppedRect(ctx, x, y, w, h, 3, '#000', '#fcfcfc'),
  cover: (ctx, img, x, y, w, h) => {
    ctx.fillStyle = '#fcfcfc';
    ctx.fillRect(x - 6, y - 6, w + 12, h + 12);
    ctx.fillStyle = '#000';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    drawSharp(ctx, pixelate(img, w, h, 3), x, y, w, h);
  },
  logo: (ctx, t) => {
    // Une manette en pixels, puis le nom du site
    const p = 4;
    const pad = ['00111111111100', '01111111111110', '11011111110111', '10001111101011', '11011111110111', '01111111111110', '00110000001100'];
    pad.forEach((row, r) => [...row].forEach((b, c) => { if (b === '1') { ctx.fillStyle = '#bcbcbc'; ctx.fillRect(60 + c * p, 50 + r * p, p, p); } }));
    ctx.fillStyle = '#f83800';
    ctx.fillRect(60 + 10 * p, 50 + 2 * p, p, p);
    writeText(ctx, t, 'Carte Mémoire', 130, 64, 24, '#fcfcfc', { weight: 700, max: 460, title: true });
  },
};

// Écran LCD : une console portable, son écran vert en quatre teintes
const LCD: [number, number, number][] = [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]];
const lcd: CardTheme = {
  id: 'lcd',
  name: () => tr('Écran LCD'),
  paper: '#9bbc0f',
  light: true,
  fixedColors: true,
  pixel: true,
  content: { x: 96, y: 74, w: 1008, h: 482 },
  colors: {
    brand: '#0f380f', label: '#306230', name: '#0f380f', muted: '#306230', stats: ['#0f380f', '#0f380f', '#0f380f', '#0f380f'],
    chipBg: '#8bac0f', chipText: '#0f380f', trophy: '#0f380f', url: '#306230',
  },
  background: (ctx) => {
    // Le boîtier en plastique gris, l'encadrement sombre de l'écran, le voyant
    const body = ctx.createLinearGradient(0, 0, 0, 630);
    body.addColorStop(0, '#d6d3cc'); body.addColorStop(1, '#b9b5ad');
    ctx.fillStyle = body;
    ctx.fillRect(0, 0, 1200, 630);
    rounded(ctx, 36, 28, 1128, 574, 26);
    ctx.fillStyle = '#5b5f6e';
    ctx.fill();
    ctx.fillStyle = '#c93a3a';
    ctx.beginPath(); ctx.arc(60, 315, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.font = `600 13px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(tr('PILES'), 46, 340);
    // L'écran
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(86, 62, 1028, 506);
  },
  overlay: (ctx) => {
    // La grille des points de l'écran, et un léger reflet
    ctx.fillStyle = 'rgba(15, 56, 15, 0.07)';
    for (let x = 86; x < 1114; x += 4) ctx.fillRect(x, 62, 1, 506);
    for (let y = 62; y < 568; y += 4) ctx.fillRect(86, y, 1028, 1);
    const g = ctx.createLinearGradient(86, 62, 600, 400);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.12)'); g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(86, 62, 1028, 506);
  },
  box: (ctx, x, y, w, h) => steppedRect(ctx, x, y, w, h, 4, '#8bac0f', '#0f380f'),
  chip: (ctx, x, y, w, h) => steppedRect(ctx, x, y, w, h, 3, '#8bac0f', '#306230'),
  cover: (ctx, img, x, y, w, h) => {
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(x - 4, y - 4, w + 8, h + 8);
    drawSharp(ctx, fourTones(img, w, h, 3, LCD), x, y, w, h);
  },
  logo: (ctx, t) => { writeText(ctx, t, 'Carte Mémoire', 60, 64, 24, '#0f380f', { weight: 700, max: 500, title: true }); },
};

// Arcade : la nuit, des néons, l'enseigne lumineuse en haut et les lignes du tube
const arcade: CardTheme = {
  id: 'arcade',
  name: () => tr('Arcade'),
  paper: '#07020f',
  titleFont: BUNGEE,
  textShadow: 'rgba(0, 0, 0, 0.85)',
  colors: {
    brand: '#ffffff', label: '#9ff6ff', name: '#ffffff', muted: '#c9b6ff', stats: ['#2bd9ff', '#ff4fd8', '#ffe14f', '#7dff6b'],
    chipBg: 'rgba(43, 217, 255, 0.12)', chipText: '#e9fdff', trophy: '#ffe14f', url: '#c9b6ff',
  },
  background: (ctx) => {
    ctx.fillStyle = '#07020f';
    ctx.fillRect(0, 0, 1200, 630);
    halo(ctx, 200, 500, 520, 'rgba(255, 43, 214, 0.22)');
    halo(ctx, 1050, 150, 520, 'rgba(43, 217, 255, 0.18)');
    // L'enseigne
    const m = ctx.createLinearGradient(0, 0, 1200, 0);
    m.addColorStop(0, '#ff2bd6'); m.addColorStop(0.5, '#7b2bff'); m.addColorStop(1, '#2bd9ff');
    ctx.fillStyle = m;
    ctx.fillRect(0, 22, 1200, 84);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    for (let x = -200; x < 1400; x += 70) {
      ctx.beginPath(); ctx.moveTo(x, 22); ctx.lineTo(x + 30, 22); ctx.lineTo(x - 10, 106); ctx.lineTo(x - 40, 106); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 104, 1200, 4);
  },
  overlay: (ctx) => { scanlines(ctx, 0.22); vignette(ctx, 0.55); },
  nameStyle: (ctx) => { ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = 22; },
  box: (ctx, x, y, w, h, i, _rand, t) => {
    const color = t.colors.stats[i];
    rounded(ctx, x, y, w, h, 10);
    ctx.fillStyle = 'rgba(7, 2, 15, 0.7)';
    ctx.fill();
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 16;
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  },
  cover: (ctx, img, x, y, w, h, i, _rand, t) => {
    const color = t.colors.stats[i % 4];
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 24;
    ctx.strokeStyle = color; ctx.lineWidth = 4;
    rounded(ctx, x, y, w, h, 6);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    rounded(ctx, x, y, w, h, 6);
    ctx.clip();
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
  },
  logo: (ctx, t) => {
    symbols(ctx, 60, 45, 26, ['#fff', '#fff', '#fff', '#fff']);
    ctx.save();
    ctx.shadowColor = '#fff'; ctx.shadowBlur = 14;
    writeText(ctx, t, 'CARTE MÉMOIRE', 200, 62, 34, '#ffffff', { weight: 400, max: 420, title: true });
    ctx.restore();
  },
};

// Synthwave : coucher de soleil rayé, montagnes et grille qui file vers l'horizon
const synthwave: CardTheme = {
  id: 'synthwave',
  name: () => tr('Synthwave'),
  paper: '#2a0640',
  titleFont: ORBITRON,
  covers: 'floor',
  textShadow: 'rgba(18, 0, 43, 0.9)',
  colors: {
    brand: '#ffffff', label: '#ffd1f4', name: '#ffffff', muted: '#ffd1f4', stats: ['#5ef2ff', '#ffffff', '#ffd25e', '#ff6bd6'],
    chipBg: 'rgba(26, 5, 51, 0.55)', chipText: '#ffffff', trophy: '#ffd25e', url: '#ffd1f4',
  },
  background: (ctx) => {
    const sky = ctx.createLinearGradient(0, 0, 0, 430);
    sky.addColorStop(0, '#12002b'); sky.addColorStop(0.55, '#5a0d6e'); sky.addColorStop(1, '#ff4f6d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1200, 430);
    // Le soleil, rayé dans sa moitié basse
    const sun = ctx.createLinearGradient(0, 160, 0, 430);
    sun.addColorStop(0, '#ffe66b'); sun.addColorStop(1, '#ff2f8b');
    ctx.save();
    ctx.beginPath(); ctx.arc(890, 400, 200, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = sun;
    ctx.fillRect(690, 200, 400, 230);
    ctx.fillStyle = '#5a0d6e';
    for (let k = 0; k < 7; k++) ctx.fillRect(690, 318 + k * 16, 400, 3 + k * 1.6);
    ctx.restore();
    // Les montagnes
    ctx.fillStyle = '#1a0533';
    ctx.beginPath(); ctx.moveTo(0, 430);
    [[80, 360], [190, 405], [310, 330], [450, 410], [560, 372], [700, 430]].forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(0, 430); ctx.fill();
    // Le sol et sa grille
    ctx.fillStyle = '#12002b';
    ctx.fillRect(0, 430, 1200, 200);
    ctx.strokeStyle = 'rgba(255, 79, 216, 0.8)';
    ctx.lineWidth = 2;
    for (let x = -1800; x <= 3000; x += 120) { ctx.beginPath(); ctx.moveTo(600, 430); ctx.lineTo(x, 630); ctx.stroke(); }
    for (let k = 0; k < 9; k++) { const y = 430 + Math.pow(k / 8, 2) * 200; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1200, y); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255, 79, 216, 0.35)';
    ctx.fillRect(0, 428, 1200, 4);
    // Une plaque de verre fumé sous le texte : il se lit sur la grille et les montagnes
    rounded(ctx, 36, 30, 590, 570, 22);
    ctx.fillStyle = 'rgba(18, 0, 43, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 107, 214, 0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  nameStyle: (ctx, _x, y) => {
    const g = ctx.createLinearGradient(0, y - 30, 0, y + 30);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#8ef3ff'); g.addColorStop(0.52, '#ff6bd6'); g.addColorStop(1, '#ffd25e');
    ctx.fillStyle = g;
    ctx.shadowColor = 'rgba(255, 79, 216, 0.8)'; ctx.shadowBlur = 18;
  },
  box: (ctx, x, y, w, h) => {
    rounded(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(18, 0, 43, 0.6)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 107, 214, 0.7)';
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  cover: (ctx, img, x, y, w, h) => {
    shadowed(ctx, () => { rounded(ctx, x, y, w, h, 6); ctx.fillStyle = '#000'; ctx.fill(); }, 'rgba(255, 47, 139, 0.7)', 26, 0);
    plainCover(ctx, img, x, y, w, h);
  },
};

// Cartouche : une cartouche de jeu en plastique gris, son étiquette porte la carte
const cartridge: CardTheme = {
  id: 'cartouche',
  name: () => tr('Cartouche'),
  paper: '#f3ead7',
  light: true,
  titleFont: BUNGEE,
  content: { x: 128, y: 146, w: 944, h: 440 },
  colors: {
    brand: '#2b2b33', label: '#5d5d66', name: '#16161b', muted: '#5d5d66', stats: ['#0f8a6a', '#16161b', '#c83a4f', '#b83a96'],
    chipBg: 'rgba(22, 22, 27, 0.08)', chipText: '#16161b', trophy: '#9a6a00', url: '#5d5d66',
  },
  background: (ctx) => {
    ctx.fillStyle = '#16161b';
    ctx.fillRect(0, 0, 1200, 630);
    halo(ctx, 600, 300, 700, 'rgba(255, 255, 255, 0.06)');
    // Le corps de la cartouche, avec son encoche en haut
    const body = ctx.createLinearGradient(0, 0, 0, 630);
    body.addColorStop(0, '#a3a5ad'); body.addColorStop(1, '#7f818a');
    shadowed(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(70, 40); ctx.lineTo(1130, 40); ctx.lineTo(1130, 600); ctx.lineTo(1100, 616); ctx.lineTo(100, 616); ctx.lineTo(70, 600); ctx.closePath();
      ctx.fillStyle = body;
      ctx.fill();
    }, 'rgba(0, 0, 0, 0.7)', 30, 12);
    // Les stries pour la prise en main
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (let k = 0; k < 6; k++) ctx.fillRect(110, 62 + k * 10, 980, 4);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    for (let k = 0; k < 6; k++) ctx.fillRect(110, 66 + k * 10, 980, 1);
    // L'étiquette, avec sa bande de couleurs en diagonale
    rounded(ctx, 112, 130, 976, 472, 14);
    ctx.fillStyle = '#f3ead7';
    ctx.fill();
    ctx.save();
    rounded(ctx, 112, 130, 976, 472, 14);
    ctx.clip();
    ['#ff6b7d', '#ffb54f', '#2fd6a6', '#4f9dff'].forEach((c, k) => {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(760 + k * 46, 130); ctx.lineTo(800 + k * 46, 130); ctx.lineTo(560 + k * 46, 602); ctx.lineTo(520 + k * 46, 602); ctx.fill();
    });
    ctx.restore();
  },
  box: (ctx, x, y, w, h) => {
    rounded(ctx, x, y, w, h, 12);
    ctx.fillStyle = '#fffaf0';
    ctx.fill();
    ctx.strokeStyle = '#16161b';
    ctx.lineWidth = 3;
    ctx.stroke();
  },
  cover: (ctx, img, x, y, w, h) => plainCover(ctx, img, x, y, w, h),
  logo: (ctx, t) => {
    symbols(ctx, 60, 52, 22, ['#0f8a6a', '#c83a4f', '#16161b', '#b83a96']);
    writeText(ctx, t, 'Carte Mémoire', 186, 64, 24, '#16161b', { weight: 800, max: 400, title: true });
  },
};

// Fanzine : papier crème, points de trame, autocollants et photos instantanées scotchées
const fanzine: CardTheme = {
  id: 'fanzine',
  name: () => tr('Fanzine'),
  paper: '#f6efdf',
  light: true,
  // La couleur choisie : le surligneur du pseudo et les autocollants des chiffres
  withAccent: (_t, bright) => ({ stickers: [bright, bright, bright, bright], nameStyle: (ctx, x, y, w) => { ctx.fillStyle = bright; ctx.fillRect(x - 8, y - 8, w + 16, 34); ctx.fillStyle = '#111'; } }),
  titleFont: BUNGEE,
  covers: 'polaroids',
  colors: {
    brand: '#111', label: '#333', name: '#111', muted: '#333', stats: ['#111', '#111', '#111', '#111'],
    chipBg: '#111', chipText: '#fff7e6', trophy: '#111', url: '#333',
  },
  background: (ctx, rand) => {
    ctx.fillStyle = '#f6efdf';
    ctx.fillRect(0, 0, 1200, 630);
    // Grain du papier
    for (let i = 0; i < 2500; i++) {
      ctx.fillStyle = `rgba(80, 60, 20, ${rand() * 0.06})`;
      ctx.fillRect(rand() * 1200, rand() * 630, 2, 2);
    }
    // Points de trame dans les coins
    for (const [cx, cy, color] of [[0, 630, '#ff86d9'], [1200, 0, '#2fd6a6']] as const) {
      ctx.fillStyle = color;
      for (let x = 0; x < 1200; x += 18) {
        for (let y = 0; y < 630; y += 18) {
          const d = Math.hypot(x - cx, y - cy);
          const r = Math.max(0, 7 - d / 60);
          if (r > 0.4) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    }
  },
  nameStyle: (ctx, x, y, w) => {
    ctx.fillStyle = '#ffe14f';
    ctx.fillRect(x - 8, y - 8, w + 16, 34);
    ctx.fillStyle = '#111';
  },
  box: (ctx, x, y, w, h, i, rand, t) => {
    const colors = t.stickers ?? ['#ffe14f', '#5ef2ff', '#ff86d9', '#7dff6b'];
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate((rand() - 0.5) * 0.12);
    ctx.fillStyle = '#111';
    ctx.fillRect(-w / 2 + 6, -h / 2 + 6, w, h);
    ctx.fillStyle = colors[i];
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  },
  chip: (ctx, x, y, w, h) => { ctx.fillStyle = '#111'; ctx.fillRect(x, y, w, h); },
  cover: (ctx, img, x, y, w, h) => plainCover(ctx, img, x, y, w, h),
  logo: (ctx, t) => {
    // Le bandeau noir prend la largeur du nom, dans la police choisie
    const w = Math.min(textWidth(ctx, t, 'CARTE MÉMOIRE', 22, 400, true), 420);
    ctx.fillStyle = '#111';
    ctx.fillRect(56, 44, w + 28, 40);
    writeText(ctx, t, 'CARTE MÉMOIRE', 70, 64, 22, '#f6efdf', { weight: 400, max: 420, title: true });
  },
};

// Vitrine : un mur de bois, une plaque sombre pour le texte, les jeux debout sur deux
// étagères en verre éclairées par le haut
const vitrine: CardTheme = {
  id: 'vitrine',
  name: () => tr('Vitrine'),
  paper: '#2a1a0e',
  titleFont: PLAYFAIR,
  textShadow: 'rgba(0, 0, 0, 0.7)',
  covers: 'shelves',
  colors: {
    brand: '#f3e6cf', label: '#cdb58f', name: '#fff4e0', muted: '#cdb58f', stats: ['#ffd28a', '#fff4e0', '#ffb38a', '#ffd9a8'],
    chipBg: 'rgba(255, 240, 210, 0.1)', chipText: '#fff4e0', trophy: '#ffd28a', url: '#cdb58f',
  },
  background: (ctx, rand) => {
    const wood = ctx.createLinearGradient(0, 0, 1200, 0);
    wood.addColorStop(0, '#3a2414'); wood.addColorStop(0.5, '#4d311b'); wood.addColorStop(1, '#3a2414');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, 1200, 630);
    // Le fil du bois : des veines verticales ondulées
    for (let k = 0; k < 90; k++) {
      const x0 = rand() * 1200;
      ctx.strokeStyle = `rgba(${rand() < 0.5 ? '20, 10, 4' : '120, 80, 45'}, ${0.12 + rand() * 0.15})`;
      ctx.lineWidth = 1 + rand() * 2;
      ctx.beginPath();
      for (let y = 0; y <= 630; y += 30) ctx.lineTo(x0 + Math.sin(y / (60 + rand() * 40) + k) * 6, y);
      ctx.stroke();
    }
    // Les spots au-dessus des étagères
    halo(ctx, 760, 0, 330, 'rgba(255, 214, 150, 0.35)');
    halo(ctx, 1020, 0, 330, 'rgba(255, 214, 150, 0.35)');
    // La plaque sombre sous le texte
    rounded(ctx, 36, 30, 590, 570, 18);
    ctx.fillStyle = 'rgba(12, 7, 3, 0.62)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  box: (ctx, x, y, w, h) => {
    rounded(ctx, x, y, w, h, 12);
    ctx.fillStyle = 'rgba(255, 235, 200, 0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 220, 170, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  },
  cover: (ctx, img, x, y, w, h) => plainCover(ctx, img, x, y, w, h),
};

// Carte mémoire : le boîtier gris, son étiquette blanche, et ses quinze blocs
const memoryCard: CardTheme = {
  id: 'carte-memoire',
  name: () => tr('Carte mémoire'),
  paper: '#f7f5ef',
  light: true,
  content: { x: 104, y: 92, w: 992, h: 452 },
  colors: {
    brand: '#24242b', label: '#5d5d66', name: '#16161b', muted: '#55555e', stats: ['#0f8a6a', '#16161b', '#c83a4f', '#b83a96'],
    chipBg: 'rgba(22, 22, 27, 0.07)', chipText: '#16161b', trophy: '#9a6a00', url: '#5d5d66',
  },
  background: (ctx) => {
    ctx.fillStyle = '#0e0e12';
    ctx.fillRect(0, 0, 1200, 630);
    halo(ctx, 600, 0, 760, 'rgba(255, 255, 255, 0.1)');
    // Le boîtier : un coin coupé en haut à droite, comme une vraie carte mémoire
    const body = ctx.createLinearGradient(0, 30, 0, 610);
    body.addColorStop(0, '#9c9da5'); body.addColorStop(1, '#6c6d76');
    shadowed(ctx, () => {
      ctx.beginPath();
      ctx.moveTo(60, 30); ctx.lineTo(1080, 30); ctx.lineTo(1150, 100); ctx.lineTo(1150, 590); ctx.quadraticCurveTo(1150, 610, 1130, 610);
      ctx.lineTo(80, 610); ctx.quadraticCurveTo(50, 610, 50, 580); ctx.lineTo(50, 50); ctx.quadraticCurveTo(50, 30, 60, 30);
      ctx.fillStyle = body;
      ctx.fill();
    }, 'rgba(0, 0, 0, 0.8)', 34, 14);
    // Le connecteur, en bas
    ctx.fillStyle = '#3d3e45';
    rounded(ctx, 420, 584, 360, 18, 4); ctx.fill();
    ctx.fillStyle = '#c9a54a';
    for (let k = 0; k < 18; k++) ctx.fillRect(430 + k * 19.5, 590, 12, 9);
    // L'étiquette, et sa bande aux quatre couleurs
    rounded(ctx, 92, 70, 1008, 500, 14);
    ctx.fillStyle = '#f7f5ef';
    ctx.fill();
    ['#2fd6a6', '#ff6b7d', '#4a4a55', '#ff86d9'].forEach((c, k) => { ctx.fillStyle = c; ctx.fillRect(92 + k * 252, 70, 252, 10); });
    ctx.fillStyle = '#9a9aa3';
    ctx.font = `700 15px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillText(tr('CARTE MÉMOIRE · 15 BLOCS'), 1080, 100);
    ctx.textAlign = 'left';
  },
  box: (ctx, x, y, w, h, i, _rand, t) => {
    rounded(ctx, x, y, w, h, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = 'rgba(22, 22, 27, 0.15)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = t.colors.stats[i];
    ctx.fillRect(x, y + h - 6, w, 6);
  },
  cover: (ctx, img, x, y, w, h) => plainCover(ctx, img, x, y, w, h),
  logo: (ctx, t) => {
    symbols(ctx, 60, 52, 22, ['#0f8a6a', '#c83a4f', '#16161b', '#b83a96']);
    writeText(ctx, t, 'Carte Mémoire', 186, 64, 24, '#16161b', { weight: 800, max: 400, title: true });
  },
};

// Holographique : une carte à collectionner brillante, reflets arc-en-ciel et éclats
const holo: CardTheme = {
  id: 'holographique',
  name: () => tr('Holographique'),
  paper: '#40405a',
  titleFont: BUNGEE,
  textShadow: 'rgba(10, 6, 30, 0.9)',
  colors: {
    brand: '#ffffff', label: '#e6e1ff', name: '#ffffff', muted: '#d9d3ff', stats: ['#7dfff0', '#ffffff', '#ffd77d', '#ff9cf0'],
    chipBg: 'rgba(10, 6, 30, 0.55)', chipText: '#ffffff', trophy: '#ffe08a', url: '#e6e1ff',
  },
  background: (ctx, rand) => {
    ctx.fillStyle = '#140c33';
    ctx.fillRect(0, 0, 1200, 630);
    // Le film holographique : arc-en-ciel en rond, très doux, et bandes de lumière en biais
    const conic = ctx.createConicGradient(0.6, 600, 315);
    ['#ff7ad9', '#ffd36b', '#7dff9c', '#6be4ff', '#9b7dff', '#ff7ad9'].forEach((c, k, all) => conic.addColorStop(k / (all.length - 1), c));
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = conic;
    ctx.fillRect(0, 0, 1200, 630);
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#ffffff';
    for (let k = -2; k < 9; k++) {
      ctx.beginPath(); ctx.moveTo(k * 170, 0); ctx.lineTo(k * 170 + 60, 0); ctx.lineTo(k * 170 - 240, 630); ctx.lineTo(k * 170 - 300, 630); ctx.fill();
    }
    ctx.restore();
    // Les éclats
    for (let i = 0; i < 60; i++) {
      const x = rand() * 1200;
      const y = rand() * 630;
      const r = 2 + rand() * 6;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + rand() * 0.5})`;
      ctx.beginPath();
      ctx.moveTo(x, y - r * 2); ctx.lineTo(x + r * 0.4, y - r * 0.4); ctx.lineTo(x + r * 2, y); ctx.lineTo(x + r * 0.4, y + r * 0.4);
      ctx.lineTo(x, y + r * 2); ctx.lineTo(x - r * 0.4, y + r * 0.4); ctx.lineTo(x - r * 2, y); ctx.lineTo(x - r * 0.4, y - r * 0.4); ctx.fill();
    }
    // Le cadre argenté de la carte, et le fond sombre sous le texte
    const frame = ctx.createLinearGradient(0, 0, 1200, 630);
    frame.addColorStop(0, '#f4f6ff'); frame.addColorStop(0.5, '#a9b0c8'); frame.addColorStop(1, '#f4f6ff');
    ctx.strokeStyle = frame;
    ctx.lineWidth = 14;
    rounded(ctx, 18, 18, 1164, 594, 26);
    ctx.stroke();
    rounded(ctx, 40, 34, 586, 562, 18);
    ctx.fillStyle = 'rgba(10, 6, 30, 0.58)';
    ctx.fill();
  },
  nameStyle: (ctx, x, _y, w) => {
    const g = ctx.createLinearGradient(x, 0, x + Math.max(w, 120), 0);
    ['#ffb3ec', '#fff0b3', '#b3ffd1', '#b3f0ff', '#d4b3ff'].forEach((c, k, all) => g.addColorStop(k / (all.length - 1), c));
    ctx.fillStyle = g;
  },
  box: (ctx, x, y, w, h) => {
    rounded(ctx, x, y, w, h, 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
  },
  cover: (ctx, img, x, y, w, h) => {
    glossyCover(ctx, img, x, y, w, h);
    // Un voile arc-en-ciel sur la jaquette
    ctx.save();
    rounded(ctx, x, y, w, h, 6);
    ctx.clip();
    ctx.globalCompositeOperation = 'soft-light';
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    ['#ff7ad9', '#ffd36b', '#7dff9c', '#6be4ff'].forEach((c, k, all) => g.addColorStop(k / (all.length - 1), c));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  },
};

// Prestige : noir profond, filets dorés, ornements aux angles, lettres à empattements
const GOLD = (ctx: Ctx, x0: number, y0: number, x1: number, y1: number) => {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#f8e7a6'); g.addColorStop(0.45, '#c8973a'); g.addColorStop(0.55, '#e9c96d'); g.addColorStop(1, '#a87a26');
  return g;
};
const prestige: CardTheme = {
  id: 'prestige',
  name: () => tr('Prestige'),
  paper: '#0b0a09',
  font: PLAYFAIR,
  colors: {
    brand: '#e9c96d', label: '#bfa76a', name: '#f3dc92', muted: '#a8977a', stats: ['#f3dc92', '#f3dc92', '#f3dc92', '#f3dc92'],
    chipBg: 'rgba(233, 201, 109, 0.08)', chipText: '#e9dcc0', trophy: '#e9c96d', url: '#a8977a',
  },
  background: (ctx) => {
    ctx.fillStyle = '#0b0a09';
    ctx.fillRect(0, 0, 1200, 630);
    // Un grain de toile, en biais
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.025)';
    ctx.lineWidth = 1;
    for (let k = -630; k < 1200; k += 6) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 630, 630); ctx.stroke(); }
    halo(ctx, 900, 300, 600, 'rgba(233, 201, 109, 0.08)');
    // Double filet doré
    ctx.strokeStyle = GOLD(ctx, 0, 0, 1200, 630);
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, 1156, 586);
    ctx.lineWidth = 1;
    ctx.strokeRect(32, 32, 1136, 566);
    // Les ornements aux quatre angles : un éventail de traits
    for (const [cx, cy, sx, sy] of [[32, 32, 1, 1], [1168, 32, -1, 1], [32, 598, 1, -1], [1168, 598, -1, -1]] as const) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.strokeStyle = GOLD(ctx, 0, 0, 60, 60);
      ctx.lineWidth = 1.5;
      for (let a = 0; a <= 4; a++) {
        const t = (a / 4) * (Math.PI / 2);
        ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(6 + Math.cos(t) * 20, 6 + Math.sin(t) * 20); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(6, 6, 20, 0, Math.PI / 2); ctx.stroke();
      ctx.restore();
    }
  },
  nameStyle: (ctx, _x, y) => {
    ctx.fillStyle = GOLD(ctx, 0, y - 30, 0, y + 30);
    ctx.shadowColor = 'rgba(233, 201, 109, 0.25)'; ctx.shadowBlur = 16;
  },
  box: (ctx, x, y, w, h) => {
    ctx.strokeStyle = GOLD(ctx, x, y, x + w, y + h);
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);
  },
  chip: (ctx, x, y, w, h) => {
    ctx.strokeStyle = 'rgba(233, 201, 109, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  },
  cover: (ctx, img, x, y, w, h) => {
    shadowed(ctx, () => { ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h); }, 'rgba(0, 0, 0, 0.8)', 20, 10);
    ctx.drawImage(img, x, y, w, h);
    ctx.strokeStyle = GOLD(ctx, x, y, x + w, y + h);
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 5, y - 5, w + 10, h + 10);
  },
  logo: (ctx, t) => {
    writeText(ctx, t, 'C A R T E   M É M O I R E', 60, 64, 22, GOLD(ctx, 60, 50, 400, 80), { weight: 500, max: 520, title: true });
    ctx.fillStyle = GOLD(ctx, 60, 50, 400, 80);
    ctx.fillRect(60, 86, 60, 1.5);
  },
};

// Terminal : un écran à phosphore vert, une invite de commande, l'image qui scintille
const PHOSPHOR = '#46ff8a';
const terminal: CardTheme = {
  id: 'terminal',
  name: () => tr('Terminal'),
  paper: '#0b2012',
  font: VT323,
  fontScale: 1.3,
  colors: {
    brand: PHOSPHOR, label: '#2fbf63', name: '#b9ffd2', muted: '#2fbf63', stats: [PHOSPHOR, PHOSPHOR, PHOSPHOR, PHOSPHOR],
    chipBg: 'rgba(70, 255, 138, 0.08)', chipText: PHOSPHOR, trophy: '#d6ff6b', url: '#2fbf63',
  },
  background: (ctx) => {
    ctx.fillStyle = '#020a05';
    ctx.fillRect(0, 0, 1200, 630);
    halo(ctx, 600, 315, 700, 'rgba(70, 255, 138, 0.1)');
  },
  overlay: (ctx) => { scanlines(ctx, 0.35, 3); vignette(ctx, 0.75); },
  nameStyle: (ctx) => { ctx.shadowColor = PHOSPHOR; ctx.shadowBlur = 16; },
  box: (ctx, x, y, w, h) => {
    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = 'rgba(70, 255, 138, 0.7)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.restore();
  },
  chip: (ctx, x, y, w, h) => {
    ctx.strokeStyle = 'rgba(70, 255, 138, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  },
  cover: (ctx, img, x, y, w, h) => {
    // La jaquette en vert phosphore
    ctx.save();
    ctx.filter = 'grayscale(1) contrast(1.15)';
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = PHOSPHOR;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.save();
    ctx.shadowColor = PHOSPHOR; ctx.shadowBlur = 12;
    ctx.strokeStyle = 'rgba(70, 255, 138, 0.8)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 4, y - 4, w + 8, h + 8);
    ctx.restore();
  },
  logo: (ctx, t) => {
    ctx.save();
    ctx.shadowColor = PHOSPHOR; ctx.shadowBlur = 10;
    writeText(ctx, t, '> carte-memoire --profil █', 60, 64, 23, PHOSPHOR, { weight: 400, max: 540, title: true });
    ctx.restore();
  },
};

// Plan technique : papier bleu quadrillé, traits blancs, cotes autour des jaquettes et cartouche
const blueprint: CardTheme = {
  id: 'plan',
  name: () => tr('Plan technique'),
  paper: '#0d4aa8',
  titleFont: ORBITRON,
  colors: {
    brand: '#ffffff', label: '#bcd3ff', name: '#ffffff', muted: '#bcd3ff', stats: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
    chipBg: 'rgba(255, 255, 255, 0.08)', chipText: '#ffffff', trophy: '#ffe58a', url: '#bcd3ff',
  },
  background: (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 1200, 630);
    g.addColorStop(0, '#0d4aa8'); g.addColorStop(1, '#0a3478');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1200, 630);
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1200; x += 20) {
      ctx.strokeStyle = x % 100 === 0 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, 630); ctx.stroke();
    }
    for (let y = 0; y <= 630; y += 20) {
      ctx.strokeStyle = y % 100 === 0 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(1200, y + 0.5); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 20, 1160, 590);
    // Le cartouche, en bas à droite
    ctx.strokeRect(900, 580, 280, 30);
    ctx.beginPath(); ctx.moveTo(1040, 580); ctx.lineTo(1040, 610); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `600 12px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(tr('ÉCHELLE 1:1'), 912, 595);
    ctx.fillText(tr('PLANCHE 1/1'), 1052, 595);
  },
  box: (ctx, x, y, w, h) => {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    // Petites marques aux angles
    ctx.fillStyle = '#ffffff';
    for (const [mx, my] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) ctx.fillRect(mx - 3, my - 3, 6, 6);
  },
  cover: (ctx, img, x, y, w, h, i) => {
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(img, x, y, w, h);
    ctx.restore();
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = '#2f6fe0';
    ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    // Une cote sous la première rangée : la largeur de la boîte, en traits fins
    if (i < 3) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + w, y - 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, y - 18); ctx.lineTo(x, y - 6); ctx.moveTo(x + w, y - 18); ctx.lineTo(x + w, y - 6); ctx.stroke();
    }
  },
};

export const CARD_THEMES: CardTheme[] = [classic, memoryCard, eightBit, lcd, arcade, synthwave, holo, prestige, cartridge, fanzine, vitrine, terminal, blueprint];

// ------------------------------------------------------------------ textes
// Textes qui n'ont pas tenu à leur place, même réduits (vérification des designs)
export const cutTexts: string[] = [];
function reportCut(theme: CardTheme, text: string) {
  if (cutTexts.length < 500) cutTexts.push(`${theme.id} · ${theme.pixel ? 'pixel' : theme.titleFont ?? theme.font ?? 'appareil'} · ${text}`);
}

export interface TextOptions {
  weight?: number;
  max?: number; // largeur disponible
  title?: boolean; // police des titres (pseudo, chiffres, logo)
  min?: number; // réduction permise avant de couper le texte (0,75 : jusqu'aux trois quarts)
}

// Le texte tel qu'il s'écrit : en police pixel (si elle connaît toutes ses lettres), sinon
// dans la police du design ; un texte sans lettres pixel passe en VT323
function textTheme(theme: CardTheme, text: string): CardTheme {
  return theme.pixel && !pixelSupports(text) ? { ...theme, pixel: false, font: VT323, titleFont: VT323, fontScale: 1.3 } : theme;
}

// Écrit un texte au style du design ; `y` = milieu de la ligne. `text` peut donner plusieurs
// formes, de la plus longue à la plus courte : la première qui tient est écrite
// (« exemplaires », puis « exempl. »). Un texte trop long se réduit, puis se termine par « … ».
export function writeText(ctx: Ctx, theme: CardTheme, text: string | string[], x: number, y: number, size: number, color: string | CanvasGradient, o: TextOptions = {}): number {
  const { weight = 500, max = 1000, title = false, min = 0.75 } = o;
  const forms = Array.isArray(text) ? text : [text];
  let t = textTheme(theme, forms.join(''));
  // En pixels, la plus petite taille lisible est 2 : un texte plus long passe en VT323
  if (t.pixel && !forms.some((form) => pixelWidth(form, 2) <= max)) t = { ...t, pixel: false, font: VT323, titleFont: VT323, fontScale: 1.3 };
  if (t.pixel) {
    const best = Math.max(2, Math.round(size / 8));
    let chosen = forms[forms.length - 1];
    let scale = 2;
    search: for (const form of forms) {
      for (let s = best; s >= 2; s--) {
        if (pixelWidth(form, s) <= max) { chosen = form; scale = s; break search; }
      }
    }
    const line = pixelText(chosen);
    const top = Math.round(y - 3.5 * scale);
    // L'ombre, un point en bas à droite
    if (t.textShadow) drawPixelText(ctx, line, x + Math.max(2, scale / 2), top + Math.max(2, scale / 2), scale, t.textShadow);
    drawPixelText(ctx, line, x, top, scale, color);
    return pixelWidth(line, scale);
  }
  const family = (title && t.titleFont) || t.font || FONT;
  const base = size * (t.fontScale ?? 1);
  const setFont = (px: number) => { ctx.font = `${weight} ${px}px ${family}`; };
  let chosen = forms[forms.length - 1];
  let fontSize = Math.ceil(base * min);
  search: for (const form of forms) {
    for (let px = base; px >= base * min; px -= 1) {
      setFont(px);
      if (ctx.measureText(form).width <= max) { chosen = form; fontSize = px; break search; }
    }
  }
  setFont(fontSize);
  ctx.textBaseline = 'middle';
  let line = chosen;
  if (ctx.measureText(line).width > max) {
    reportCut(t, chosen);
    while (line.length > 1 && ctx.measureText(`${line}…`).width > max) line = line.slice(0, -1);
    line = `${line.trimEnd()}…`;
  }
  ctx.save();
  if (t.textShadow && ctx.shadowBlur === 0) {
    ctx.shadowColor = t.textShadow; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
  }
  ctx.fillStyle = color;
  ctx.fillText(line, x, y);
  const width = ctx.measureText(line).width;
  ctx.restore();
  return width;
}

export function textWidth(ctx: Ctx, theme: CardTheme, text: string, size: number, weight = 500, title = false): number {
  const t = textTheme(theme, text);
  if (t.pixel) return pixelWidth(text, Math.max(2, Math.round(size / 8)));
  ctx.font = `${weight} ${size * (t.fontScale ?? 1)}px ${(title && t.titleFont) || t.font || FONT}`;
  return ctx.measureText(text).width;
}
