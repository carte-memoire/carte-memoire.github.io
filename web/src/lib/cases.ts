// Ce que le site sait de chaque console, au-delà de la table platform : le boîtier
// habituel (forme des jaquettes affichées, cadre de l'appareil photo, format du
// recadrage) et le nom que les collectionneurs donnent à l'édition standard.
// À COMPLÉTER à chaque nouvelle console importée (Game Boy : carré ; GameCube : proche
// du DVD…) : c'est le seul endroit du site à toucher. Une console absente prend le
// boîtier CD et l'édition « Standard ».
import { tr } from './i18n';

export type CaseFormat = 'cd' | 'dvd' | 'carton' | 'carton-jp' | 'carton-snes' | 'carton-sfc' | 'carton-gb' | 'carton-gb-jp' | 'disquette' | 'boitier-md' | 'carton-n64-jp' | 'carton-gba-jp' | 'carton-multitap' | 'boitier-gc-jp' | 'free';
export type BoxFormat = Exclude<CaseFormat, 'free'>;

// Largeur / hauteur du recto : boîtier CD 120 × 120 mm, boîtier DVD 135 × 190 mm, boîte en
// carton NES 127 × 178 mm (debout), boîte Famicom 142 × 98 mm (couchée, comme presque toutes
// les boîtes japonaises), étui de disquette Famicom Disk System 88 × 98 mm ; boîte Super
// Nintendo (Amérique du Nord et Europe) 179 × 127 mm, couchée, et Super Famicom 105 × 190 mm,
// haute et étroite (proportions des scans : 1,41 et 0,55) ; boîte Game Boy presque carrée
// (Amérique du Nord, Europe : 125 × 125 mm, la même pour la Game Boy Color) et en hauteur au Japon (96 × 121 mm, mesurée ;
// les scans, 0,86, sont un peu plus larges) ;
// boîtier en plastique de la Mega Drive, 133 × 187 mm (les scans des trois régions ont le même
// rapport, 0,71, à peu près celui d'un boîtier DVD) ; Nintendo 64 : la boîte couchée de la Super
// Nintendo en Amérique du Nord et en Europe (mêmes protections de collectionneurs, scans 1,43), et au
// Japon une boîte debout (138 × 192 mm, mesurée ; scans 0,715) ; Game Boy Advance : la petite boîte carrée
// de la Game Boy en Amérique du Nord et en Europe (les mêmes protections de collectionneurs, 125 × 125
// mm ; scans 1,0), une petite boîte couchée au Japon (137 × 87 mm, mesures des fabricants de
// protections japonais ; scans 1,57) ; pack PlayStation avec Multitap : grande boîte
// en carton couchée, 378 × 234 mm (mesurée sur celle de Crash Team Racing) ; GameCube : le
// boîtier DVD en Amérique du Nord et en Europe (mêmes protections de collectionneurs que la PS2 et
// la Wii ; boîtiers de rechange 135 × 190 × 14 mm), et au Japon un petit boîtier glissé dans un
// étui en carton, 106 × 148 mm (147 × 105 × 15 mm d'après le fabricant japonais de protections 3A, 149 × 107 × 17
// mm d'après Wikipédia) ; les scans des trois régions ont le même rapport, 0,71 à 0,72
// Le recto en millimètres, largeur × hauteur, dans le sens où il se lit (boîtier CD : la face
// sans la charnière, carrée comme sa jaquette, à la hauteur d'un boîtier PAL)
export const BOX_MM: Record<BoxFormat, { w: number; h: number }> = {
  cd: { w: 130, h: 130 }, dvd: { w: 135, h: 190 }, carton: { w: 127, h: 178 }, 'carton-jp': { w: 142, h: 98 },
  'carton-snes': { w: 179, h: 127 }, 'carton-sfc': { w: 105, h: 190 }, 'carton-gb': { w: 125, h: 125 }, 'carton-gb-jp': { w: 96, h: 121 },
  disquette: { w: 88, h: 98 }, 'boitier-md': { w: 133, h: 187 }, 'carton-n64-jp': { w: 138, h: 192 }, 'carton-gba-jp': { w: 137, h: 87 },
  'carton-multitap': { w: 378, h: 234 }, 'boitier-gc-jp': { w: 106, h: 148 },
};
export const CASE_RATIO = Object.fromEntries(
  (Object.entries(BOX_MM) as [BoxFormat, { w: number; h: number }][]).map(([format, { w, h }]) => [format, w / h]),
) as Record<BoxFormat, number>;

interface ConsoleTraits {
  box: BoxFormat;
  // Boîtier des versions japonaises, s'il n'est pas le même (Famicom : la boîte en largeur)
  boxJapan?: BoxFormat;
  // « Black Label » : l'édition standard européenne et américaine (pas au Japon)
  blackLabel?: boolean;
  // Les jeux sont des cartouches, des disquettes (sinon des disques)
  cartridge?: boolean;
  diskette?: boolean;
  // Bande cartonnée glissée sur la tranche des boîtes japonaises (PlayStation)
  spineCard?: boolean;
}

const CONSOLE_TRAITS: Record<string, ConsoleTraits> = {
  PS1: { box: 'cd', blackLabel: true, spineCard: true },
  PS2: { box: 'dvd', blackLabel: true, spineCard: true },
  // NES (et Famicom, ses versions japonaises) : boîte en carton, cartouche
  NES: { box: 'carton', boxJapan: 'carton-jp', cartridge: true },
  // Famicom Disk System : la disquette dans un étui en plastique translucide
  FDS: { box: 'disquette', diskette: true },
  // Super Nintendo (et Super Famicom, ses versions japonaises) : boîte en carton couchée en
  // Amérique du Nord et en Europe, haute et étroite au Japon ; cartouche
  SNES: { box: 'carton-snes', boxJapan: 'carton-sfc', cartridge: true },
  // Game Boy : petite boîte en carton, presque carrée (en hauteur au Japon) ; cartouche
  GB: { box: 'carton-gb', boxJapan: 'carton-gb-jp', cartridge: true },
  // Game Boy Color : les mêmes petites boîtes que la Game Boy
  GBC: { box: 'carton-gb', boxJapan: 'carton-gb-jp', cartridge: true },
  // Game Boy Advance : la même boîte carrée (Amérique du Nord, Europe), couchée au Japon ; cartouche
  GBA: { box: 'carton-gb', boxJapan: 'carton-gba-jp', cartridge: true },
  // Mega Drive : boîtier en plastique qui s'ouvre comme un livre, la jaquette glissée sous une
  // pochette transparente, dans les trois régions ; cartouche
  MD: { box: 'boitier-md', cartridge: true },
  // Nintendo 64 : la boîte en carton couchée de la Super Nintendo (Amérique du Nord, Europe), debout
  // au Japon ; cartouche
  N64: { box: 'carton-snes', boxJapan: 'carton-n64-jp', cartridge: true },
  // GameCube : boîtier DVD noir (Amérique du Nord, Europe), petit étui en carton au Japon ; le
  // mini-DVD de 8 cm
  GC: { box: 'dvd', boxJapan: 'boitier-gc-jp' },
  // Dreamcast : boîtier CD dans les trois régions (épais en Europe, 143 × 126 × 21 mm ; le
  // boîtier CD habituel en Amérique du Nord et au Japon), jaquette carrée ; au Japon, la
  // bande cartonnée sur la tranche ; le GD-ROM
  DC: { box: 'cd', spineCard: true },
};

// Boîtier d'une console connue (selon la zone de la version, si on la connaît), sinon rien
// (la forme suivra alors l'image)
export function platformCase(platform?: string | null, zone?: string | null): BoxFormat | null {
  const traits = CONSOLE_TRAITS[platform ?? ''];
  return (zone === 'NTSC-J' ? traits?.boxJapan : undefined) ?? traits?.box ?? null;
}

// L'édition standard de cette console s'appelle-t-elle « Black Label » ?
export function hasBlackLabel(platform?: string | null): boolean {
  return CONSOLE_TRAITS[platform ?? '']?.blackLabel === true;
}

// Le jeu lui-même : un disque ou une cartouche (contenu d'un exemplaire, « jeu seul »…)
export const isCartridge = (platform?: string | null): boolean => CONSOLE_TRAITS[platform ?? '']?.cartridge === true;
export const mediaName = (platform?: string | null): string =>
  (isCartridge(platform) ? tr('Cartouche') : CONSOLE_TRAITS[platform ?? '']?.diskette ? tr('Disquette') : tr('Disque'));
export const hasSpineCard = (platform?: string | null): boolean => CONSOLE_TRAITS[platform ?? '']?.spineCard === true;

// Pack PlayStation vendu avec l'adaptateur Multitap (Crash Team Racing, Speed Freaks, Le Monde
// des Bleus) : le jeu dans une grande boîte en carton couchée, 378 × 234 × 45 mm, à côté de
// l'adaptateur ; sur l'étagère, il prend la place de trois boîtiers
export function isMultitapPack(platform?: string | null, editionType?: string | null, editionName?: string | null): boolean {
  return platform === 'PS1' && editionType === 'bundle' && /multi\s*-?\s*tap/i.test(editionName ?? '');
}
export const MULTITAP_PLACES = 3;

// Jeux PS1 sur plusieurs disques (décision de l'utilisateur, 2026-12-08 ; recherche sur les vrais
// boîtiers : docs/boitiers-speciaux-ps1-pal.md). Le boîtier double (« fatbox », 142 × 125 × 24 mm)
// dès 3 disques en Europe ; en Amérique du Nord et au Japon dès 2 disques (aucun jeu d'origine en
// boîtier fin à 2 disques). Un jeu européen à 2 disques est dans le boîtier PAL normal, un second
// plateau noir clipsé au dos de la jaquette avant. release.case_format note les exceptions :
// 'double' pour un jeu vendu en boîtier double avec moins de disques (premiers jeux PAL, Metal Gear
// Solid en Europe…, d'après la liste de Gamopat), 'normal' pour un jeu vendu dans le boîtier normal
// malgré ses disques. Zone inconnue : la règle européenne (le site range ses boîtiers au format
// européen)
export function isDoubleCase(platform?: string | null, zone?: string | null, mediaCount?: number | null, caseFormat?: string | null): boolean {
  if (platform !== 'PS1' || caseFormat === 'normal') return false;
  return caseFormat === 'double' || (mediaCount ?? 1) >= (zone === 'NTSC-U' || zone === 'NTSC-J' ? 2 : 3);
}
// Sur l'étagère, un boîtier double prend la place de 24 / 17 boîtiers PAL (ses 24 mm d'épaisseur)
export const DOUBLE_CASE_PLACES = 24 / 17;

// La boîte telle qu'elle est posée, de face et dans le sens de lecture, dans l'exposition de Ma
// collection : ses vraies dimensions (en mm). Collector, bundle ou console inconnue (`format`
// null) : la boîte n'est pas connue, elle a la largeur du boîtier habituel de la console et la
// forme de son image.
export interface ExhibitBox { format: BoxFormat | null; w: number; h: number }
export function exhibitBox(platform?: string | null, editionType?: string | null, zone?: string | null, editionName?: string | null): ExhibitBox {
  const standard = platformCase(platform, zone);
  const format = isMultitapPack(platform, editionType, editionName) ? 'carton-multitap'
    : editionType === 'collector' || editionType === 'bundle' ? null : standard;
  const { w, h } = BOX_MM[format ?? standard ?? 'dvd'];
  return { format, w, h };
}

// Le nombre de colonnes de la grille de l'exposition que prend une boîte (colonnes de
// EXHIBIT_TRACK mm, espace de EXHIBIT_GAP mm avec la suivante compris : styles.css, .is-to-scale)
export const EXHIBIT_TRACK = 5;
export const EXHIBIT_GAP = 14;
export const exhibitSpan = (box: ExhibitBox): number => Math.ceil((box.w + EXHIBIT_GAP) / EXHIBIT_TRACK);

// Une édition collector ou un bundle n'a pas forcément le boîtier standard : sans cadre (sauf
// les packs avec Multitap, tous dans la même boîte)
export function caseFormatFor(platform?: string | null, editionType?: string | null, zone?: string | null, editionName?: string | null): CaseFormat {
  if (isMultitapPack(platform, editionType, editionName)) return 'carton-multitap';
  if (editionType === 'collector' || editionType === 'bundle') return 'free';
  return platformCase(platform, zone) ?? 'cd';
}

// Verso PS1 : la feuille glissée sous le plateau. Elle peut être envoyée seule (le dos) ou
// entière, avec ses deux tranches pliées de part et d'autre (tranche gauche | dos | tranche
// droite, d'une seule pièce). Feuille PAL mesurée par l'utilisateur (2026-12-05) : 163 × 122 mm,
// chaque tranche 13 mm, donc un dos de 137 × 122 mm (1,123, comme les versos ScreenScraper) ;
// Amérique du Nord et Japon : le dos seul des versos ScreenScraper, 1,168 et 1,165 (feuille pas
// encore mesurée). Pas le pack avec Multitap (une boîte en carton).
export const PS1_PAL_SHEET_MM = { w: 163, h: 122, spine: 13 };
export function ps1BackRatio(zone?: string | null): number {
  return zone === 'NTSC-U' ? 1.168 : zone === 'NTSC-J' ? 1.165 : (PS1_PAL_SHEET_MM.w - 2 * PS1_PAL_SHEET_MM.spine) / PS1_PAL_SHEET_MM.h;
}
export const hasFoldedBack = (platform?: string | null, editionType?: string | null, editionName?: string | null): boolean =>
  platform === 'PS1' && !isMultitapPack(platform, editionType, editionName);
// Un verso avec ses tranches est nettement plus large que le dos seul (exemple : 1,35 en
// Europe) ; recadré « avec ses tranches », il reste entre ces bornes
export const FOLDED_MIN = 1.08;
export const FOLDED_MAX = 1.5;
// La part de la largeur d'un verso que prend CHAQUE tranche (0 : le dos seul) ; les deux tranches
// ont la même largeur. PAL : la part mesurée sur la feuille (13 / 163), qui reste juste sur un scan
// un peu étiré en largeur ou en hauteur (Toshinden : 1000 × 728, plis à 74 et 926 px) ; ailleurs,
// d'après le dos seul
export function backSpineShare(ratio: number, zone?: string | null): number {
  const back = ps1BackRatio(zone);
  if (ratio < back * FOLDED_MIN || ratio > back * FOLDED_MAX) return 0;
  return zone === 'NTSC-U' || zone === 'NTSC-J' ? (ratio - back) / 2 / ratio : PS1_PAL_SHEET_MM.spine / PS1_PAL_SHEET_MM.w;
}
