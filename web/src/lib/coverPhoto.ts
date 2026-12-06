import { tr } from './i18n';
import { CASE_RATIO, FOLDED_MAX, FOLDED_MIN, PS1_PAL_SHEET_MM, ps1BackRatio, type CaseFormat } from './cases';

export { caseFormatFor, type CaseFormat } from './cases';

// Recadrage d'une photo de jaquette : on pose un coin sur chaque coin de la boîte,
// et l'image est redressée (perspective), même photographiée de biais. Tout se passe
// dans le navigateur.

export interface Point { x: number; y: number }
// Haut-gauche, haut-droite, bas-droite, bas-gauche
export type Quad = [Point, Point, Point, Point];

// Format de la jaquette : boîtier CD (PS1, presque carré), boîtier DVD (PS2,
// 135 × 190 mm), ou libre (sans cadre : les proportions de ce qui est photographié,
// pour les éditions collector, les bundles, les boîtes en carton…). Le boîtier de
// chaque console est dans lib/cases.ts.
// Un format proposé au recadrage : proportions fixes (`ratio`), ou celles des coins posés,
// bornées par `min` et `max` ; `guides` : des traits verticaux à montrer au recadrage (part de la
// largeur : les plis d'un verso avec ses tranches)
export interface FormatChoice<F extends string = string> { value: F; label: string; ratio: number | null; min?: number; max?: number; guides?: number[] }

export const CASE_FORMATS: FormatChoice<CaseFormat>[] = [
  { value: 'cd', label: tr('Boîtier CD (carré)'), ratio: CASE_RATIO.cd },
  { value: 'dvd', label: tr('Boîtier DVD (PS2, GameCube)'), ratio: CASE_RATIO.dvd },
  { value: 'carton', label: tr('Boîte en carton (NES)'), ratio: CASE_RATIO.carton },
  { value: 'carton-jp', label: tr('Boîte en carton, en largeur (Famicom)'), ratio: CASE_RATIO['carton-jp'] },
  { value: 'carton-snes', label: tr('Boîte en carton, en largeur (Super Nintendo, Nintendo 64)'), ratio: CASE_RATIO['carton-snes'] },
  { value: 'carton-sfc', label: tr('Boîte en carton, haute et étroite (Super Famicom)'), ratio: CASE_RATIO['carton-sfc'] },
  { value: 'carton-gb', label: tr('Petite boîte carrée (Game Boy, Game Boy Color, Game Boy Advance)'), ratio: CASE_RATIO['carton-gb'] },
  { value: 'carton-gb-jp', label: tr('Petite boîte en hauteur (Game Boy japonaise)'), ratio: CASE_RATIO['carton-gb-jp'] },
  { value: 'disquette', label: tr('Étui de disquette (Famicom Disk System)'), ratio: CASE_RATIO.disquette },
  { value: 'boitier-md', label: tr('Boîtier en plastique (Mega Drive)'), ratio: CASE_RATIO['boitier-md'] },
  { value: 'carton-n64-jp', label: tr('Boîte en carton, en hauteur (Nintendo 64 japonaise)'), ratio: CASE_RATIO['carton-n64-jp'] },
  { value: 'carton-gba-jp', label: tr('Petite boîte en largeur (Game Boy Advance japonaise)'), ratio: CASE_RATIO['carton-gba-jp'] },
  { value: 'carton-multitap', label: tr('Grande boîte en carton, en largeur (PlayStation avec Multitap)'), ratio: CASE_RATIO['carton-multitap'] },
  { value: 'boitier-gc-jp', label: tr('Petit boîtier en plastique (GameCube japonaise)'), ratio: CASE_RATIO['boitier-gc-jp'] },
  { value: 'free', label: tr('Sans cadre (libre)'), ratio: null },
];
export const fixedRatio = (format: CaseFormat): number => CASE_FORMATS.find((f) => f.value === format)?.ratio ?? 1;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

// Largeur / hauteur : celle du format, ou estimée d'après les côtés du quadrilatère
export function coverRatio(format: string, quad: Quad, formats: FormatChoice[] = CASE_FORMATS): number {
  const choice = formats.find((f) => f.value === format);
  if (choice?.ratio) return choice.ratio;
  const width = (distance(quad[0], quad[1]) + distance(quad[3], quad[2])) / 2;
  const height = (distance(quad[0], quad[3]) + distance(quad[1], quad[2])) / 2;
  return height > 0 ? Math.min(choice?.max ?? 3, Math.max(choice?.min ?? 1 / 3, width / height)) : 1;
}

// Verso PS1 (lib/cases.ts, ps1BackRatio) : le dos seul, aux proportions fixes de la zone, ou la
// feuille entière avec ses deux tranches (PAL : aux proportions de la feuille mesurée, 163 × 122 mm,
// pour que ses plis tombent toujours au même endroit ; ailleurs, pas encore mesurée, celles des
// coins posés, bornées : le boîtier 3D reconnaît ses tranches à sa largeur), ou libre
export type BackFormat = 'back' | 'back-spines' | 'free';
export function backFormats(zone?: string | null): FormatChoice<BackFormat>[] {
  const back = ps1BackRatio(zone);
  const measured = zone !== 'NTSC-U' && zone !== 'NTSC-J';
  return [
    { value: 'back', label: tr('Dos seul'), ratio: back },
    measured
      ? { value: 'back-spines', label: tr('Dos avec ses deux tranches'), ratio: PS1_PAL_SHEET_MM.w / PS1_PAL_SHEET_MM.h,
        guides: [PS1_PAL_SHEET_MM.spine / PS1_PAL_SHEET_MM.w, 1 - PS1_PAL_SHEET_MM.spine / PS1_PAL_SHEET_MM.w] }
      : { value: 'back-spines', label: tr('Dos avec ses deux tranches'), ratio: null, min: back * (FOLDED_MIN + 0.02), max: back * (FOLDED_MAX - 0.02) },
    { value: 'free', label: tr('Sans cadre (libre)'), ratio: null },
  ];
}
// Tranche proposée seule (étagère, côtés du boîtier 3D) : PAL, la bande imprimée de la feuille,
// 13 × 122 mm (mesurée) ; ailleurs, pas encore mesurée, celles des coins posés ; ou libre
export type SpineFormat = 'spine' | 'free';
export function spineFormats(zone?: string | null): FormatChoice<SpineFormat>[] {
  const measured = zone !== 'NTSC-U' && zone !== 'NTSC-J';
  return [
    measured
      ? { value: 'spine', label: tr('Tranche'), ratio: PS1_PAL_SHEET_MM.spine / PS1_PAL_SHEET_MM.h }
      : { value: 'spine', label: tr('Tranche'), ratio: null, min: 0.03, max: 0.25 },
    { value: 'free', label: tr('Sans cadre (libre)'), ratio: null, min: 0.02 },
  ];
}

// Le format de départ d'un verso : avec ses tranches si l'image est nettement plus large que le dos seul
export const guessBackFormat = (ratio: number, zone?: string | null): BackFormat =>
  (ratio >= ps1BackRatio(zone) * FOLDED_MIN ? 'back-spines' : 'back');

// Taille finale : dans 480 × 672, comme les jaquettes du site
export function outputSize(ratio: number, maxWidth = 480, maxHeight = 672): { width: number; height: number } {
  return ratio >= maxWidth / maxHeight
    ? { width: maxWidth, height: Math.round(maxWidth / ratio) }
    : { width: Math.round(maxHeight * ratio), height: maxHeight };
}

// Quadrilatère de départ : l'image entière, un peu en retrait des bords
export function insetQuad(width: number, height: number, margin = 0.06): Quad {
  const mx = width * margin;
  const my = height * margin;
  return [{ x: mx, y: my }, { x: width - mx, y: my }, { x: width - mx, y: height - my }, { x: mx, y: height - my }];
}

// Carré unité → quadrilatère (homographie, méthode de Heckbert)
function squareToQuad(q: Quad) {
  const [p0, p1, p2, p3] = q;
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  let g = 0, h = 0;
  const den = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(dx3) + Math.abs(dy3) > 1e-9 && Math.abs(den) > 1e-12) {
    g = (dx3 * dy2 - dx2 * dy3) / den;
    h = (dx1 * dy3 - dx3 * dy1) / den;
  }
  return {
    a: p1.x - p0.x + g * p1.x, b: p3.x - p0.x + h * p3.x, c: p0.x,
    d: p1.y - p0.y + g * p1.y, e: p3.y - p0.y + h * p3.y, f: p0.y,
    g, h,
  };
}

// Grille d'alignement du recadrage : des cases à peu près carrées, 6 rangées sur la hauteur ;
// une tranche étroite n'a que des traits horizontaux. Parts de la largeur (cols) et de la hauteur (rows)
export function alignmentGrid(ratio: number, rowCount = 6): { cols: number[]; rows: number[] } {
  const colCount = Math.max(1, Math.round(rowCount * ratio));
  const cuts = (n: number) => Array.from({ length: n - 1 }, (_, i) => (i + 1) / n);
  return { cols: cuts(colCount), rows: cuts(rowCount) };
}

// Le point (s, t) du carré unité (0 à 1, de gauche à droite et de haut en bas) dans le
// quadrilatère, perspective comprise : un trait de pli suit la photo prise de biais
export function pointInQuad(quad: Quad, s: number, t: number): Point {
  const m = squareToQuad(quad);
  const w = m.g * s + m.h * t + 1;
  return { x: (m.a * s + m.b * t + m.c) / w, y: (m.d * s + m.e * t + m.f) / w };
}

// Verso avec ses tranches dont les plis ne tombent pas aux mesures standard : chaque bande
// (tranche, dos, tranche), prise entre les plis réglés sur la photo (`folds`), est redressée à
// part et posée à sa place standard (`guides`). L'image finale a toujours les proportions du
// format : le boîtier 3D y retrouve ses tranches. Sans réglage, un seul redressement.
export function warpFolded(source: HTMLCanvasElement, quad: Quad, width: number, height: number, folds: number[], guides: number[]): HTMLCanvasElement {
  if (folds.length !== guides.length || folds.every((f, i) => Math.abs(f - guides[i]) < 1e-4)) return warpCover(source, quad, width, height);
  const from = [0, ...folds, 1], to = [0, ...guides, 1];
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const context = out.getContext('2d')!;
  for (let i = 0; i < from.length - 1; i++) {
    const [a, b] = [from[i], from[i + 1]];
    const x0 = Math.round(to[i] * width), x1 = Math.round(to[i + 1] * width);
    if (x1 <= x0 || b <= a) continue;
    const strip: Quad = [pointInQuad(quad, a, 0), pointInQuad(quad, b, 0), pointInQuad(quad, b, 1), pointInQuad(quad, a, 1)];
    context.drawImage(warpCover(source, strip, x1 - x0, height), x0, 0);
  }
  return out;
}

// La part de la largeur (0 à 1) du point de la ligne du milieu le plus proche de `p`, entre
// `min` et `max` : la position d'un pli qu'on fait glisser sur la photo
export function foldAt(quad: Quad, p: Point, min: number, max: number): number {
  const gap = (s: number) => { const q = pointInQuad(quad, s, 0.5); return Math.hypot(q.x - p.x, q.y - p.y); };
  let lo = min, hi = max;
  for (let i = 0; i < 40; i++) {
    const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3;
    if (gap(m1) < gap(m2)) hi = m2; else lo = m1;
  }
  return (lo + hi) / 2;
}

// Les bornes d'un pli : une tranche de la moitié au double de sa largeur standard
export function foldRange(guides: number[], index: number): [number, number] {
  const width = index === 0 ? guides[0] : 1 - guides[index];
  return index === 0 ? [width * 0.5, width * 2] : [1 - width * 2, 1 - width * 0.5];
}

// La jaquette redressée : chaque point de l'image finale va chercher sa couleur dans la
// photo (interpolation bilinéaire). La photo est d'abord réduite vers ~2× la taille
// finale par le navigateur (réduction de qualité), pour éviter le crénelage.
export function warpCover(source: HTMLCanvasElement, quad: Quad, width: number, height: number): HTMLCanvasElement {
  const xs = quad.map((p) => p.x), ys = quad.map((p) => p.y);
  const left = Math.max(0, Math.floor(Math.min(...xs))), top = Math.max(0, Math.floor(Math.min(...ys)));
  const right = Math.min(source.width, Math.ceil(Math.max(...xs))), bottom = Math.min(source.height, Math.ceil(Math.max(...ys)));
  const boxW = Math.max(1, right - left), boxH = Math.max(1, bottom - top);
  const quadW = Math.max(distance(quad[0], quad[1]), distance(quad[3], quad[2]), 1);
  const quadH = Math.max(distance(quad[0], quad[3]), distance(quad[1], quad[2]), 1);
  const scale = Math.min(1, (2 * width) / quadW, (2 * height) / quadH);

  const work = document.createElement('canvas');
  work.width = Math.max(1, Math.round(boxW * scale));
  work.height = Math.max(1, Math.round(boxH * scale));
  const workContext = work.getContext('2d', { willReadFrequently: true })!;
  workContext.imageSmoothingQuality = 'high';
  workContext.drawImage(source, left, top, boxW, boxH, 0, 0, work.width, work.height);
  const src = workContext.getImageData(0, 0, work.width, work.height).data;
  const sw = work.width, sh = work.height;

  const m = squareToQuad(quad.map((p) => ({ x: (p.x - left) * scale, y: (p.y - top) * scale })) as Quad);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const outContext = out.getContext('2d')!;
  const image = outContext.createImageData(width, height);
  const dst = image.data;
  for (let v = 0; v < height; v++) {
    const t = (v + 0.5) / height;
    for (let u = 0; u < width; u++) {
      const s = (u + 0.5) / width;
      const w = m.g * s + m.h * t + 1;
      const x = Math.min(sw - 1, Math.max(0, (m.a * s + m.b * t + m.c) / w - 0.5));
      const y = Math.min(sh - 1, Math.max(0, (m.d * s + m.e * t + m.f) / w - 0.5));
      const x0 = Math.floor(x), y0 = Math.floor(y);
      const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1);
      const fx = x - x0, fy = y - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
      const o = (v * width + u) * 4;
      for (let k = 0; k < 3; k++) {
        const top_ = src[i00 + k] + (src[i10 + k] - src[i00 + k]) * fx;
        const bottom_ = src[i01 + k] + (src[i11 + k] - src[i01 + k]) * fx;
        dst[o + k] = top_ + (bottom_ - top_) * fy;
      }
      dst[o + 3] = 255;
    }
  }
  outContext.putImageData(image, 0, 0);
  return out;
}

// Rotation d'un quart de tour (1 : sens des aiguilles d'une montre, -1 : sens inverse),
// avec les coins posés, qui suivent l'image
export function rotatePhoto(source: HTMLCanvasElement, quad: Quad, turn: 1 | -1): { image: HTMLCanvasElement; quad: Quad } {
  const image = document.createElement('canvas');
  image.width = source.height;
  image.height = source.width;
  const context = image.getContext('2d')!;
  context.translate(image.width / 2, image.height / 2);
  context.rotate((turn * Math.PI) / 2);
  context.drawImage(source, -source.width / 2, -source.height / 2);
  const move = (p: Point): Point => (turn === 1 ? { x: source.height - p.y, y: p.x } : { x: p.y, y: source.width - p.x });
  const [tl, tr_, br, bl] = quad.map(move);
  // Le coin qui se retrouve en haut à gauche devient le premier
  return { image, quad: turn === 1 ? [bl, tl, tr_, br] : [tr_, br, bl, tl] };
}
