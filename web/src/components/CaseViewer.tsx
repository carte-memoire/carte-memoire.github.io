import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { obiColors, SpineFace, spineKind } from './Spine';
import { CameraIcon } from './Cover';
import { prefersReducedMotion } from '../lib/motion';
import { backSpineShare, hasFoldedBack, isDoubleCase, isMultitapPack } from '../lib/cases';
import { tr } from '../lib/i18n';

// Un jeu sorti de l'étagère : son boîtier glisse vers soi, tranche en avant, puis pivote
// pour montrer sa jaquette, au centre de l'écran. Il suit un peu la souris (on le fait
// tourner) ; à la fermeture, il retourne à sa place sur l'étagère. Boîtiers au format
// européen, aux proportions réelles : CD 142 × 125 × 10,4 mm, DVD 135 × 190 × 14 mm.
// PS1 : trois formats. Europe (PAL) : boîtier épais, charnière noire avec « PlayStation »
// moulé ; Amérique du Nord : boîtier CD plat, charnière noire à alvéoles ; Japon : boîtier
// presque aussi épais que l'européen, charnière à nervures verticales, et la bande cartonnée (obi).
export const CASE_MM: Record<string, { w: number; h: number; d: number }> = {
  // Face mesurée sur un boîtier PAL : 143 × 130 mm. Épaisseur des PS1 : la largeur des tranches de
  // ScreenScraper (toutes la même dans une région : 65 × 680 px en Europe, soit 12,4 mm pour
  // 130 mm ; 37 × 680 au Japon, l'obi, 7,1 mm ; 7,5 mm pour 130 aux États-Unis), plus l'épaisseur
  // des faces avant et arrière (CASE_WALL_MM), pour que les boîtiers sans scan aient la même que
  // les autres. Un boîtier dont la tranche est scannée prend exactement la largeur de son scan,
  // plus ses faces.
  // Mesures de l'utilisateur sur un boîtier PAL (2026-12-05) : 143 × 130 × 17 mm, la tranche de la
  // feuille 13 mm entre deux faces de 2 mm
  'ps1-pal': { w: 143, h: 130, d: 17 },
  // Amérique du Nord et Japon : boîtier CD ordinaire, 142 × 125 × 10 mm (mesures de l'utilisateur,
  // 2026-12-06 : les plus courantes, certaines éditions diffèrent)
  'ps1-us': { w: 142, h: 125, d: 10 },
  'ps1-jp': { w: 142, h: 125, d: 10 },
  // Boîtier double (« fatbox ») des jeux sur plusieurs disques, le même dans les trois régions :
  // 142 × 125 × 25 mm pour psxpaldb (boîtiers PAL de 2 à 5 disques), 141 × 124 × 24 mm pour un
  // fabricant de boîtiers CD à 4 disques ; aussi haut qu'un boîtier CD, donc moins que le boîtier PAL
  // normal. Trois pièces sur la même charnière : une coque avant et une coque arrière peu profondes,
  // un plateau central noir épais entre les deux (lib/cases.ts, isDoubleCase)
  'ps1-double': { w: 142, h: 125, d: 24 },
  // PS2 : boîtier DVD dans toutes les régions, 135 × 190 × 13,5 mm (mesuré par l'utilisateur,
  // 2026-12-10) ; seuls la matière et la tranche changent : bleu translucide en Europe, noir en
  // Amérique du Nord et au Japon. La jaquette (verso + tranche + recto, une seule feuille) :
  // 273 × 183 mm, soit un recto de 129,75 × 183 (PS2_SLEEVE, styles.css .cv-ps2)
  ps2: { w: 135, h: 190, d: 13.5 },
  'ps2-us': { w: 135, h: 190, d: 13.5 },
  'ps2-jp': { w: 135, h: 190, d: 13.5 },
  // NES : boîte en carton, 126 × 177 × 23 mm en Europe, 130 × 180 × 24 mm en Amérique du Nord ;
  // Famicom (Japon) : boîte plus petite, à l'horizontale, 142 × 98 × 22 mm (mesures de l'utilisateur,
  // 2026-12-06 : les tailles les plus courantes, certaines éditions diffèrent)
  nes: { w: 126, h: 177, d: 23 },
  'nes-us': { w: 130, h: 180, d: 24 },
  'nes-jp': { w: 142, h: 98, d: 22 },
  // Famicom Disk System : étui en plastique translucide, 88 × 98 × 9,5 mm, la jaquette en papier
  // sous la face, la disquette (jaune) derrière
  fds: { w: 88, h: 98, d: 9.5 },
  // Super Nintendo : boîte en carton couchée, 179 × 127 × 33 mm (Amérique du Nord, Europe :
  // protections de collectionneurs, proportions des scans) ; Super Famicom : haute et étroite,
  // 105 × 190 × 30 mm
  snes: { w: 179, h: 127, d: 33 },
  'snes-jp': { w: 105, h: 190, d: 30 },
  // Game Boy et Game Boy Color : petite boîte en carton carrée, 125 × 125 × 25 mm ; au Japon, en
  // hauteur, 96 × 121 × 21 mm (mesures de l'utilisateur, 2026-12-06)
  gb: { w: 125, h: 125, d: 25 },
  'gb-jp': { w: 96, h: 121, d: 21 },
  // Game Boy Advance : en Amérique du Nord et en Europe, la boîte de la Game Boy (ci-dessus : les mêmes
  // protections de collectionneurs) ; au Japon, petite boîte couchée, 137 × 87 × 21 mm (mesures
  // concordantes de fabricants de protections japonais ; scans 1,57)
  'gba-jp': { w: 137, h: 87, d: 21 },
  // Mega Drive : boîtier en plastique noir, 133 × 187 × 23 mm (rapport des scans : 0,71 ; épaisseur
  // relevée sur des photos de piles de boîtes), le même dans les trois régions
  md: { w: 133, h: 187, d: 23 },
  // Nintendo 64 : boîte en carton couchée, 180 × 126 × 32 mm en Europe, 178 × 124 × 32 mm en
  // Amérique du Nord ; au Japon, debout, 138 × 192 × 30 mm (mesures de l'utilisateur, 2026-12-06)
  n64: { w: 180, h: 126, d: 32 },
  'n64-us': { w: 178, h: 124, d: 32 },
  'n64-jp': { w: 138, h: 192, d: 30 },
  // Pack PlayStation avec Multitap (Crash Team Racing, Speed Freaks, Le Monde des Bleus) : grande
  // boîte en carton couchée, 378 × 234 × 45 mm (mesurée sur celle de Crash Team Racing)
  'ps1-multitap': { w: 378, h: 234, d: 45 },
  // GameCube : boîtier DVD noir en Amérique du Nord et en Europe (135 × 190 × 14 mm) ; au Japon,
  // petit boîtier en plastique glissé dans un étui en carton imprimé (106 × 148 × 16 mm : 147 × 105
  // × 15 mm d'après le fabricant japonais de protections 3A, 149 × 107 × 17 mm d'après Wikipédia ;
  // épaisseur ≈ 1/9 de la hauteur sur la photo d'une collection japonaise complète)
  gc: { w: 135, h: 190, d: 14 },
  'gc-jp': { w: 106, h: 148, d: 16 },
  // Dreamcast (PROVISOIRE, à refaire d'après de vraies photos) : boîtier CD épais en Europe, 143 ×
  // 126 × 21 mm (mesures d'un fabricant de protections) ; le boîtier CD habituel en Amérique du
  // Nord et au Japon, 142 × 125 × 10 mm. Il prend l'aspect des boîtiers CD de la PS1
  dc: { w: 143, h: 126, d: 21 },
  'dc-us': { w: 142, h: 125, d: 10 },
  'dc-jp': { w: 142, h: 125, d: 10 },
};

// Face du boîtier PS1 PAL, mesurée par l'utilisateur (2026-12-06) : la bande noire « PlayStation »
// (11,5 mm), l'interstice de l'ouverture (0,4 mm), puis le cadre d'acrylique clair (2 mm) tout autour
// de la jaquette ; en haut et en bas, ce cadre est la languette qui passe aussi sur la bande. Une seule
// source pour le boîtier 3D (variables CSS --pal-*, styles.css) et pour son ouverture (CaseOpening)
export const PS1_PAL_FACE_MM = { band: 11.5, gap: 0.4, frame: 2 };
const palMm = CASE_MM['ps1-pal'];
export const PS1_PAL_FACE = {
  band: PS1_PAL_FACE_MM.band / palMm.w,
  lid: (PS1_PAL_FACE_MM.band + PS1_PAL_FACE_MM.gap) / palMm.w,
  inlayLeft: (PS1_PAL_FACE_MM.band + PS1_PAL_FACE_MM.gap + PS1_PAL_FACE_MM.frame) / palMm.w,
  inlayRight: PS1_PAL_FACE_MM.frame / palMm.w,
  rim: PS1_PAL_FACE_MM.frame / palMm.h,
};
export const PS1_PAL_FACE_VARS = {
  ['--pal-band-w' as string]: PS1_PAL_FACE.band, ['--pal-inlay-l' as string]: PS1_PAL_FACE.inlayLeft,
  ['--pal-inlay-r' as string]: PS1_PAL_FACE.inlayRight, ['--pal-rim' as string]: PS1_PAL_FACE.rim,
} as CSSProperties;

// Boîtier en plastique : sa tranche imprimée (le scan) est un peu moins large que le boîtier,
// qui a en plus l'épaisseur de sa face avant et de sa face arrière, 1,5 mm chacune (dans tous les
// boîtiers). Boîte en carton : son côté est la tranche elle-même, rien ne s'ajoute.
const CASE_WALL_MM = 1.5;
// Boîtier double : la tranche n'est pas plate (photo de l'utilisateur, Final Fantasy VIII PAL,
// 2026-12-08) : une bande imprimée par coque, sous l'acrylique bombé de la coque, et entre les
// deux, en creux, la paroi noire du plateau central : sa largeur et sa profondeur (mm)
const FAT_GROOVE_MM = 2.6;
const FAT_SUNK_MM = 1.6;
const PAL_WALL_MM = 2;
// Part de la tranche théorique d'un verso montrée sur le côté du boîtier (le reste, côté pli, est
// laissé de côté : voir sheetSpine)
const SPINE_SAFE = 0.92;
const CARDBOARD = new Set(['nes', 'nes-us', 'nes-jp', 'snes', 'snes-jp', 'gb', 'gb-jp', 'gba-jp', 'n64', 'n64-us', 'n64-jp', 'ps1-multitap', 'gc-jp']);

// Dreamcast (provisoire) : l'aspect des boîtiers CD de la PS1, épais en Europe, fin ailleurs
const DC_LOOK: Record<string, string> = { dc: 'cv-ps1 cv-ps1-pal', 'dc-us': 'cv-ps1 cv-ps1-us', 'dc-jp': 'cv-ps1 cv-ps1-us' };

// Format du boîtier PS2 selon la zone de la version (zone inconnue : européen)
function ps2Format(zone: string | null | undefined): string {
  return zone === 'NTSC-U' ? 'ps2-us' : zone === 'NTSC-J' ? 'ps2-jp' : 'ps2';
}

// Coins arrondis (vus de face) du boîtier PS1 européen : chaque coin est un quart de cylindre
// en deux facettes, sur toute l'épaisseur. Pour chacune : le centre de l'arrondi et l'angle de
// la facette autour de l'axe de profondeur (0° = vers le haut, sens des aiguilles d'une montre).
function cornerFacets(w: number, h: number, r: number): { x: number; y: number; angle: number }[] {
  const corners: [number, number, number][] = [[-w / 2 + r, -h / 2 + r, 0], [w / 2 - r, -h / 2 + r, 90], [w / 2 - r, h / 2 - r, 180], [-w / 2 + r, h / 2 - r, 270]];
  return corners.flatMap(([x, y, start]) => [start - 67.5, start - 22.5].map((angle) => ({ x, y, angle })));
}

export interface Pulled {
  from: DOMRect;
  // La tranche sur l'étagère : sa place reste vide tant que le jeu est sorti
  source?: HTMLElement;
  release: { local_title: string; product_code: string | null; edition_type: string; edition_name?: string | null; zone?: string | null; media_count?: number | null; case_format?: string | null; platform: { short_name: string } };
  src: string | null;
  // Le verso de la version, s'il est dans la base : il s'affiche au dos du boîtier
  backSrc?: string | null;
  // La vraie tranche de la version (scan), s'il y en a une : elle remplace la tranche dessinée
  spineSrc?: string | null;
  meta: string;
  // Lien vers la fiche (absent quand on y est déjà)
  gameHref?: string;
  // Sorti d'une jaquette (fiche d'un jeu) plutôt que d'une tranche : il part de face
  fromCover?: boolean;
  // PS1 japonaise : l'exemplaire a-t-il sa bande cartonnée (obi) ? Sans réponse : oui, comme vendu
  spineCard?: boolean | null;
}


// onPropose : son propre exemplaire sans jaquette, à prendre en photo
export function CaseViewer({ pulled, onClose, onEdit, onPropose }: { pulled: Pulled; onClose: () => void; onEdit?: () => void; onPropose?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const box = useRef<HTMLDivElement>(null);
  // L'ombre du boîtier sur le « sol », sous lui une fois arrivé au centre
  const shadow = useRef<HTMLDivElement>(null);
  const turn = useRef<HTMLDivElement>(null);
  // Le boîtier en main : glissé à la souris ou au doigt, il tourne dans tous les sens (recto,
  // verso, tranches, dessus, dessous) et garde un peu d'élan quand on le lâche ; les flèches du
  // clavier le tournent aussi. Sans clic enfoncé, il reste immobile : la souris ne le fait pas
  // pencher en passant.
  const angle = useRef({ x: 0, y: 0 });
  const grip = useRef<{ id: number; x: number; y: number; t: number; vx: number; vy: number } | null>(null);
  const spin = useRef(0);
  const closing = useRef(false);
  // La tranche sur l'étagère (sa place reste vide tant que le jeu est sorti)
  const spot = useRef(pulled.source);
  const kind = spineKind(pulled.release.platform.short_name) ?? 'ps1';
  const pack = isMultitapPack(pulled.release.platform.short_name, pulled.release.edition_type, pulled.release.edition_name);
  // Le pack avec Multitap est rangé debout sur l'étagère (plus haut que large, sa grande tranche
  // devant : styles.css, .spine-ps1.is-multitap) : sorti, il se tourne dans le sens de lecture ;
  // rangé, il se remet debout
  const zone = pulled.release.zone;
  const double = isDoubleCase(pulled.release.platform.short_name, zone, pulled.release.media_count, pulled.release.case_format);
  const format = pack ? 'ps1-multitap' : kind === 'ps1' ? (double ? 'ps1-double' : zone === 'NTSC-U' ? 'ps1-us' : zone === 'NTSC-J' ? 'ps1-jp' : 'ps1-pal')
    : kind === 'ps2' ? ps2Format(pulled.release.zone)
      : kind === 'nes' ? (pulled.release.zone === 'NTSC-J' ? 'nes-jp' : pulled.release.zone === 'NTSC-U' ? 'nes-us' : 'nes')
        : kind === 'n64' ? (pulled.release.zone === 'NTSC-J' ? 'n64-jp' : pulled.release.zone === 'NTSC-U' ? 'n64-us' : 'n64')
        : kind === 'snes' ? (pulled.release.zone === 'NTSC-J' ? 'snes-jp' : 'snes')
        : kind === 'gc' ? (pulled.release.zone === 'NTSC-J' ? 'gc-jp' : 'gc')
        : kind === 'dc' ? (pulled.release.zone === 'NTSC-J' ? 'dc-jp' : pulled.release.zone === 'NTSC-U' ? 'dc-us' : 'dc')
          : kind === 'gb' ? (pulled.release.zone === 'NTSC-J' ? (pulled.release.platform.short_name === 'GBA' ? 'gba-jp' : 'gb-jp') : 'gb') : kind;
  // Tranche dessinée selon la région du boîtier (sur l'étagère, toujours au format européen)
  const region = format === 'ps2-us' || format === 'ps1-us' || format === 'dc-us' || ((kind === 'md' || double) && zone === 'NTSC-U') ? 'us'
    : (double && zone === 'NTSC-J') || format === 'ps1-jp' || format === 'ps2-jp' || format === 'nes-jp' || format === 'snes-jp' || format === 'n64-jp' || format === 'gb-jp' || format === 'gba-jp' || format === 'gc-jp' || format === 'dc-jp' || (kind === 'md' && pulled.release.zone === 'NTSC-J') ? 'jp' : undefined;
  // PS1 japonaise (boîtier simple ou double) : la bande cartonnée (obi) glissée sur la tranche, avec
  // ses rabats sur la face et le dos (sauf si l'exemplaire ne l'a plus)
  const japan = format === 'ps1-jp' || (double && zone === 'NTSC-J');
  const obi = japan && pulled.spineCard !== false;
  // Vraie tranche : celle d'une version japonaise est l'obi, qu'on ne montre pas sur un
  // exemplaire qui ne l'a plus (la tranche dessinée, sans obi, la remplace)
  const spineSrc = pack || (japan && !obi) ? null : pulled.spineSrc;
  // Nintendo 64 européenne ou américaine (boîte en paysage) : la vraie tranche est le grand côté du
  // dessus (scan ScreenScraper, redressé à l'import pour l'étagère) ; elle y retourne, à
  // l'endroit (le logo à droite, au-dessus de celui du recto), et les petits côtés gardent la
  // tranche dessinée. Rangée debout sur l'étagère, comme le pack avec Multitap
  const longSpine = (format === 'n64' || format === 'n64-us') && Boolean(spineSrc);
  const upright = (pack || longSpine) && !pulled.fromCover;
  // Proportions de la vraie tranche (largeur / hauteur) : l'épaisseur du boîtier les suit, pour que
  // le scan couvre la tranche exactement. Lues sur la tranche de l'étagère d'où sort le boîtier
  // (déjà chargée), sinon en chargeant le scan ; en attendant, l'épaisseur habituelle
  const [spineRatio, setSpineRatio] = useState<number | null>(() => {
    const img = pulled.source?.querySelector<HTMLImageElement>('.spine-image');
    return spineSrc && img?.complete && img.naturalHeight ? img.naturalWidth / img.naturalHeight : null;
  });
  useEffect(() => {
    if (!spineSrc || spineRatio) return;
    let active = true;
    const img = new Image();
    img.src = spineSrc;
    img.decode().then(() => { if (active && img.naturalHeight) setSpineRatio(img.naturalWidth / img.naturalHeight); }, () => undefined);
    return () => { active = false; };
  }, [spineSrc, spineRatio]);
  // Verso PS1 envoyé entier, avec ses deux tranches (tranche gauche | dos | tranche droite) : la part
  // de la largeur que prend chaque tranche (0 : le dos seul), d'après ses proportions (lib/cases.ts)
  const folded = kind === 'ps1' && hasFoldedBack(pulled.release.platform.short_name, pulled.release.edition_type, pulled.release.edition_name);
  const [backRatio, setBackRatio] = useState<number | null>(null);
  useEffect(() => {
    if (!folded || !pulled.backSrc) return;
    let active = true;
    const img = new Image();
    img.src = pulled.backSrc;
    img.decode().then(() => { if (active && img.naturalHeight) setBackRatio(img.naturalWidth / img.naturalHeight); }, () => undefined);
    return () => { active = false; };
  }, [folded, pulled.backSrc]);
  const share = folded && pulled.backSrc && backRatio ? backSpineShare(backRatio, pulled.release.zone) : 0;
  // Le dos, au milieu de la feuille, élargi pour que ses tranches sortent du cadre ; chaque tranche,
  // elle, va sur un côté du boîtier. Vue de dos, la tranche gauche de la feuille est du côté de
  // l'ouverture (cv-side), la droite du côté de la charnière (cv-spine) : pliées, elles s'y posent
  // telles quelles, sans les retourner
  // (posé en absolu : le cadre du dos centre son contenu, ce qui décalait l'image élargie et
  // laissait voir le début de la tranche droite)
  const sheet = share > 0 ? { position: 'absolute', top: 0, height: '100%', width: `${100 / (1 - 2 * share)}%`, left: `${(-100 * share) / (1 - 2 * share)}%`, maxWidth: 'none' } as CSSProperties : undefined;
  // Chaque tranche part du bord de la feuille et s'arrête un peu avant le pli (SPINE_SAFE) : sur
  // un scan un peu rogné ou étiré, le pli n'est pas tout à fait où on l'attend, et le début du dos
  // laissait une bande sombre d'un côté du logement (Toshinden : pli à 74 px sur 1000 pour 80
  // attendus). Les plis ne se détectent pas de façon sûre dans l'image (Actua Soccer : lettres et
  // fonds noirs contre les plis). `outer` : le bord de la feuille, à gauche (0) ou à droite (1)
  const sheetSpine = (outer: 0 | 1) => {
    if (!(share > 0 && pulled.backSrc)) return null;
    const part = share * SPINE_SAFE;
    const from = outer === 0 ? 0 : 1 - part;
    return (
      <span className="cv-sheet-spine" aria-hidden="true">
        <img src={pulled.backSrc} alt="" draggable={false} style={{ width: `${100 / part}%`, marginLeft: `${(-100 * from) / part}%` }} />
      </span>
    );
  };
  // Boîte Super Famicom dont l'illustration est imprimée de côté (Square : Final Fantasy VI,
  // Chrono Trigger…) : la jaquette, plus large que haute, est tournée d'un quart de tour
  const [sideways, setSideways] = useState(false);
  const mm = CASE_MM[format];
  // La moitié de l'écran en hauteur (400 px au plus), et jamais plus large que l'écran moins une
  // marge : sur téléphone, le boîtier PS1 européen (plus large que haut) débordait
  const height = Math.min(window.innerHeight * 0.5, 400, (window.innerWidth - 56) * mm.h / mm.w);
  const k = height / mm.h;
  const [w, h] = [mm.w * k, height];
  // PS1 Europe, d'après photos : coins arrondis (≈ 2 mm). Les tranches et les bords du dessus et
  // du dessous s'arrêtent avant le coin, que des facettes arrondissent : l'acrylique du dessus
  // s'enroule jusqu'à la tranche, sans angle vif ni trou au sommet
  // PS2 aussi : sinon chaque face arrondissait ses propres coins, et au sommet les trois
  // arrondis laissaient une marche entre la tranche et les bords. Son arrondi a l'épaisseur
  // du cadre bleu autour de la jaquette (0,8 %) : au bout de la tranche, le bleu des coins
  // en est le prolongement exact, pas plus épais
  const round = format === 'ps1-pal' ? h * 0.016 : kind === 'ps2' ? h * 0.008 : 0;
  const facet = 2 * round * Math.sin(Math.PI / 8) * 1.06;
  // Épaisseur : la largeur de la vraie tranche sur toute sa hauteur, plus les deux faces (bornée,
  // au cas où un scan serait mal recadré), sinon celle du format. La tranche scannée est posée
  // entre les deux faces (--spine-wall, Spine.tsx)
  // PS2 : la feuille de la jaquette fait le tour de la tranche, d'une face à l'autre (pas de bord)
  const wall = CARDBOARD.has(format) || kind === 'ps2' ? 0 : (format === 'ps1-pal' ? PAL_WALL_MM : CASE_WALL_MM) * k;
  // Boîtier double : ses 24 mm toujours ; les tranches de ScreenScraper n'en donnent pas l'épaisseur
  // (FF VIII PAL : 65 × 680 px, comme un boîtier simple), elles sont étirées sur toute la tranche
  // Verso avec ses tranches : la largeur d'une de ses tranches (prioritaire sur le scan de la tranche)
  const stripRatio = share > 0 && backRatio ? share * backRatio : spineSrc ? spineRatio : null;
  // PS1 PAL : toujours 17 mm (mesures de l'utilisateur), donc un logement de 13 mm pile entre les
  // deux faces de 2 mm ; la tranche (scan ou feuille du verso) y est mise à la largeur
  // PS2 : toujours 13,5 mm (mesuré), la tranche scannée est mise à cette largeur
  const d = format === 'ps1-pal' || format === 'ps1-double' || kind === 'ps2' ? mm.d * k
    : stripRatio ? Math.min(Math.max((longSpine ? w - 2 * round : h - 2 * round) * stripRatio + 2 * wall, mm.d * k * 0.5), mm.d * k * 1.6) : mm.d * k;

  // Trajet entre la tranche sur l'étagère et le centre de la scène
  function keyframes(): Keyframe[] {
    const { from } = pulled;
    const dx = from.left + from.width / 2 - window.innerWidth / 2;
    const dy = from.top + from.height / 2 - window.innerHeight * 0.4;
    // Debout, la tranche visible sur l'étagère est la grande (sa hauteur y est la largeur w)
    const s = pulled.fromCover ? from.width / w : from.height / (upright ? w : h);
    const start = pulled.fromCover || upright ? 0 : 90;
    const reach = pulled.fromCover ? 0.15 : 0.4;
    // Un seul mouvement continu, calculé image par image (pas d'étapes qui marquent un
    // temps d'arrêt) : le jeu glisse hors de l'étagère vers soi, tranche en avant, et
    // dans la foulée vient au centre en grandissant et pivote jusqu'à montrer sa jaquette
    const smooth = (a: number, b: number, t: number) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
    const frames: Keyframe[] = [];
    const steps = 30;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const pull = smooth(0, 0.4, t);
      const travel = smooth(0.12, 1, t);
      const scale = s * (1 + reach * pull) * (1 - travel) + travel;
      const lift = Math.sin(Math.PI * travel) * 28;
      const angle = start + (24 - start) * smooth(0.2, 1, t);
      // Debout : le dessus de la boîte (sa grande tranche) face à soi, en hauteur (rotateX, rotateZ),
      // qui se redresse en chemin jusqu'au sens de lecture
      const stand = upright ? 1 - smooth(0.12, 0.85, t) : 0;
      const tumble = upright ? ` rotateZ(${((longSpine ? -90 : 90) * stand).toFixed(2)}deg) rotateX(${(-90 * stand).toFixed(2)}deg)` : '';
      frames.push({ transform: `translate(${(dx * (1 - travel)).toFixed(1)}px, ${(dy * (1 - travel) - lift).toFixed(1)}px) scale(${scale.toFixed(4)}) rotateY(${angle.toFixed(2)}deg)${tumble}`, offset: t });
    }
    return frames;
  }

  const opened = useEffectEvent(() => {
    dialog.current?.showModal();
    // Sa place reste vide sur l'étagère pendant qu'il est sorti
    if (spot.current) spot.current.style.visibility = 'hidden';
    if (!prefersReducedMotion()) {
      box.current?.animate(keyframes(), { duration: 1150, fill: 'both' });
      // L'ombre apparaît quand le boîtier approche de sa place, pas pendant le trajet
      shadow.current?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: 1150, fill: 'both' });
    }
  });
  const restore = () => { if (spot.current) spot.current.style.visibility = ''; };
  useLayoutEffect(() => {
    opened();
    const el = spot.current;
    return () => { if (el) el.style.visibility = ''; };
  }, []);

  // L'orientation donnée au boîtier (inclinaison bornée : on voit le dessus ou le dessous, sans
  // le retourner tête en bas) ; `smooth` : en douceur (clavier, bouton), sinon tout de suite (main)
  function setTurn(x: number, y: number, smooth: boolean) {
    const el = turn.current;
    if (!el) return;
    angle.current = { x: Math.max(-90, Math.min(90, x)), y };
    el.classList.toggle('is-held', !smooth);
    el.style.setProperty('--turn-x', `${angle.current.x.toFixed(1)}deg`);
    el.style.setProperty('--turn-y', `${y.toFixed(1)}deg`);
    // Le reflet du film plastique (et les couleurs de l'hologramme) glissent dès qu'on penche le
    // boîtier, comme sous une lampe : au milieu (50 %) de face, à un bord ou l'autre vers 30 à 45°
    // de côté ; sans saut, recto comme verso. Pencher en haut ou en bas les fait glisser aussi.
    const rad = Math.PI / 180;
    const film = 50 + 55 * Math.sin(y * rad) + 25 * Math.sin(angle.current.x * rad);
    el.style.setProperty('--film', `${Math.round(Math.max(0, Math.min(100, film)))}%`);
    // Le reflet de la lampe sur le plastique s'avive à mesure qu'on penche le boîtier
    const glare = 0.15 + 1.6 * Math.abs(Math.sin(y * rad)) + 1.3 * Math.abs(Math.sin(angle.current.x * rad));
    el.style.setProperty('--glare', Math.min(1, glare).toFixed(2));
  }

  function grab(event: PointerEvent<HTMLDivElement>) {
    if (closing.current || (event.pointerType === 'mouse' && event.button !== 0)) return;
    cancelAnimationFrame(spin.current);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointeur déjà relâché : le glisser se fera sans capture
    }
    grip.current = { id: event.pointerId, x: event.clientX, y: event.clientY, t: performance.now(), vx: 0, vy: 0 };
  }

  function drag(event: PointerEvent<HTMLDivElement>) {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    const now = performance.now();
    const dt = Math.max(8, now - g.t);
    Object.assign(g, { x: event.clientX, y: event.clientY, t: now, vx: dx / dt, vy: dy / dt });
    setTurn(angle.current.x - dy * 0.5, angle.current.y + dx * 0.5, false);
  }

  // Lâché en mouvement : il continue un peu sur sa lancée
  function letGo(event: PointerEvent<HTMLDivElement>) {
    const g = grip.current;
    if (!g || g.id !== event.pointerId) return;
    grip.current = null;
    if (prefersReducedMotion() || performance.now() - g.t > 90) return;
    // (degrés par image : 4 par pixel/ms, au plus 18 ; il ralentit vite)
    const cap = (v: number) => Math.max(-18, Math.min(18, v));
    let vy = cap(g.vx * 4);
    let vx = cap(-g.vy * 4);
    const step = () => {
      vy *= 0.9;
      vx *= 0.9;
      if (Math.abs(vx) < 0.05 && Math.abs(vy) < 0.05) return;
      setTurn(angle.current.x + vx, angle.current.y + vy, false);
      spin.current = requestAnimationFrame(step);
    };
    spin.current = requestAnimationFrame(step);
  }

  function keyTurn(event: KeyboardEvent<HTMLDialogElement>) {
    const steps: Record<string, [number, number]> = { ArrowLeft: [0, -30], ArrowRight: [0, 30], ArrowUp: [30, 0], ArrowDown: [-30, 0] };
    const step = steps[event.key];
    if (!step || (event.target as HTMLElement).closest('a, button')) return;
    event.preventDefault();
    setTurn(angle.current.x + step[0], angle.current.y + step[1], true);
  }

  // Fermer : le boîtier se remet droit, refait le chemin à l'envers et se range dans sa place
  function close() {
    if (closing.current) return;
    closing.current = true;
    cancelAnimationFrame(spin.current);
    if (angle.current.x || angle.current.y) {
      // Le plus court chemin vers la face : pas de tour complet en trop
      setTurn(angle.current.x, ((angle.current.y % 360) + 540) % 360 - 180, false);
      void turn.current?.offsetWidth;
      setTurn(0, 0, true);
    }
    const done = () => { restore(); dialog.current?.close(); onClose(); };
    if (prefersReducedMotion() || !box.current) return done();
    // Le même mouvement à l'envers, d'une traite
    const back = keyframes().reverse().map((f, i, all) => ({ transform: f.transform, offset: i / (all.length - 1) }));
    shadow.current?.animate([{ opacity: 1 }, { opacity: 0, offset: 0.35 }, { opacity: 0 }], { duration: 950, fill: 'both' });
    box.current.animate(back, { duration: 950, fill: 'both' }).finished.then(done, done);
  }

  const face = (style: CSSProperties) => ({ ...style, position: 'absolute' } as CSSProperties);
  // Boîtier double, tranche en relief (sauf sous l'obi japonais, d'un seul tenant, ou avec la feuille
  // du verso) : les deux coques, la rainure entre elles (FAT_GROOVE_MM, FAT_SUNK_MM)
  const fat = format === 'ps1-double' && !obi && share === 0;
  const groove = FAT_GROOVE_MM * k;
  const sunk = FAT_SUNK_MM * k;
  const shellW = (d - groove) / 2;
  const title = pulled.release.local_title;
  return (
    <dialog ref={dialog} className={`case-viewer cv-${pack ? 'pack' : kind} cv-${format}${DC_LOOK[format] ? ` ${DC_LOOK[format]}` : ''}${region ? ` cv-region-${region}` : ''}${obi ? ' has-obi' : ''}${obi && spineSrc ? ' has-real-obi' : ''}`} aria-label={title}
      onCancel={(event) => { event.preventDefault(); close(); }} onKeyDown={keyTurn}
      onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="cv-stage" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        <div ref={shadow} className="cv-shadow" aria-hidden="true"
          style={{ width: w * 1.15, height: Math.max(16, h * 0.09), marginLeft: -w * 0.575, marginTop: h / 2 + h * 0.03 }} />
        <div ref={box} className="cv-box" onPointerDown={grab} onPointerMove={drag} onPointerUp={letGo} onPointerCancel={letGo}
          onDragStart={(event) => event.preventDefault()} style={{ width: w, height: h, marginLeft: -w / 2, marginTop: -h / 2, ['--case-h' as string]: `${h}px`, ['--round' as string]: `${round}px`, ...PS1_PAL_FACE_VARS,
            ...(pack && pulled.src ? { ['--pack-art' as string]: `url("${pulled.src}")` } : {}),
            // Vrai obi sur la tranche (scan) : ses rabats blancs, comme les obis PS1, plutôt que les
            // couleurs inventées de l'obi dessiné
            ...(japan ? (obi && spineSrc ? { ['--obi-back' as string]: '#f3f2ee', ['--obi-text' as string]: '#17171b' } : obiColors(pulled.release.local_title)) : {}) } as CSSProperties}>
          <div ref={turn} className="cv-turn">
            {/* Face : la jaquette sous le plastique (couvercle transparent du boîtier CD,
                pochette du boîtier DVD), avec ce qu'on voit autour d'elle */}
            <div className="cv-face cv-front" style={face({ width: w, height: h, transform: `translateZ(${d / 2}px)` })}>
              <span className="cv-hinge">{format === 'ps1-pal' && <span className="cv-hinge-text">PlayStation</span>}</span>
              {/* PS1 Europe : le décroché du couvercle en acrylique, entre la charnière noire et la jaquette */}
              {format === 'ps1-pal' && <span className="cv-step" />}
              <span className="cv-inlay">
                {pulled.src ? (
                  <img src={pulled.src} alt="" draggable={false} className={sideways ? 'is-sideways' : undefined}
                    style={sideways ? ({ width: h, height: w } as CSSProperties) : undefined}
                    onLoad={(event) => {
                      const img = event.currentTarget;
                      if (format === 'snes-jp' && img.naturalWidth > img.naturalHeight * 1.2) setSideways(true);
                    }} />
                ) : (
                  <span className="cv-nocover">
                    <CameraIcon size={22} />
                    <strong>{title}</strong>
                    <span className="cover-missing-text">{tr('En attente de jaquette')}</span>
                  </span>
                )}
                {/* Jeux PAL seulement (pas les versions de zone inconnue) : l'étiquette hologramme
                    collée en bas à gauche, toujours au même endroit, à la place qu'elle a sur une
                    vraie jaquette PAL (un scan recadré peut avoir son texte dessous). Dessin à
                    nous, sans le logo de la marque ; ses couleurs changent quand le boîtier tourne */}
                {(format === 'ps1-pal' || format === 'ps1-double') && zone === 'PAL' && <span className="cv-holo" aria-hidden="true"><span className="cv-holo-text" /><span className="cv-holo-ghost" /><span className="cv-holo-window"><span className="cv-holo-emblem" /></span><span className="cv-holo-big" /></span>}
              </span>
              {/* L'obi, côté face : son rabat aux couleurs du jeu, l'étiquette « NTSC J » en haut, le titre */}
              {obi && <span className="cv-obi"><span className="cv-obi-label">NTSC J</span><span className="cv-obi-title">{title}</span></span>}
              <span className="cv-gloss" />
            </div>
            {/* Dos : le verso n'est pas dans la base ; on voit le dos de la jaquette, sombre (Famicom
                Disk System : la disquette jaune à travers le plastique) */}
            <div className="cv-face cv-back" style={face({ width: w, height: h, transform: `rotateY(180deg) translateZ(${d / 2}px)` })}>
              {kind === 'fds' && <span className="cv-diskette" />}
              <span className={pulled.backSrc ? 'cv-inlay cv-back-inlay has-image' : 'cv-inlay cv-back-inlay'}>
                {pulled.backSrc
                  ? <img src={pulled.backSrc} alt="" draggable={false} style={sheet} />
                  : <><span>{title}</span>{pulled.release.product_code && <small>{pulled.release.product_code}</small>}</>}
              </span>
              {obi && <span className="cv-obi cv-obi-back" />}
              <span className="cv-gloss" />
            </div>
            {fat ? (
              <>
                {/* Boîtier double : une face par coque (la coque avant côté face, à droite de la
                    tranche) ; le scan montre les deux bandes côte à côte, chaque coque a la sienne.
                    Tranche dessinée : le titre sur chaque bande, comme les vraies */}
                {(['back', 'front'] as const).map((side) => (
                  <div key={side} className={`cv-face cv-fat-shell cv-fat-${side}`} style={face({ width: shellW, height: h - 2 * round, top: round, left: (w - shellW) / 2,
                    transform: `translateZ(${(side === 'front' ? 1 : -1) * (groove + shellW) / 2}px) rotateY(-90deg) translateZ(${w / 2}px)`, ['--spine-w' as string]: `${shellW}px` })}>
                    <span className="cv-fat-strip"><SpineFace release={pulled.release} region={region} src={spineSrc} /></span>
                    <span className="cv-gloss" />
                  </div>
                ))}
                {/* La rainure : le fond (la paroi du plateau central) et ses deux bords */}
                <div className="cv-face cv-fat-groove" style={face({ width: groove, height: h - 2 * round, top: round, left: (w - groove) / 2, transform: `rotateY(-90deg) translateZ(${w / 2 - sunk}px)` })} />
                {[1, -1].map((s) => (
                  <div key={s} className="cv-face cv-fat-groove-side" style={face({ width: sunk, height: h - 2 * round, top: round, left: (w - sunk) / 2,
                    transform: `translateX(${(sunk - w) / 2}px) translateZ(${(s * groove) / 2}px)${s > 0 ? ' rotateY(180deg)' : ''}` })} />
                ))}
              </>
            ) : (
              <div className="cv-face cv-spine" style={face({ width: d, height: h - 2 * round, top: round, left: (w - d) / 2, transform: `rotateY(-90deg) translateZ(${w / 2}px)`, ['--spine-w' as string]: `${d}px`, ['--spine-wall' as string]: `${wall}px` })}>
                {/* Japon avec son obi : l'obi couvre la tranche de la feuille */}
                {share > 0 && !obi ? sheetSpine(1) : <SpineFace release={pulled.release} region={region} src={longSpine ? null : spineSrc} />}
                <span className="cv-gloss" />
              </div>
            )}
            {/* Côté ouverture : la seconde tranche du verso (boîtier CD), le plastique lisse et sa rainure (DVD) */}
            <div className="cv-face cv-side" style={face({ width: d, height: h - 2 * round, top: round, left: (w - d) / 2, transform: `rotateY(90deg) translateZ(${w / 2}px)`, ['--spine-w' as string]: `${d}px`, ['--spine-wall' as string]: `${wall}px` })}>
              {/* Boîte en carton : le titre aussi sur l'autre tranche */}
              {/* (Japon : la vraie tranche est celle de l'obi, qui n'entoure que le côté charnière) */}
              {share > 0 ? sheetSpine(0)
                : (kind === 'ps1' || kind === 'dc' || kind === 'nes' || kind === 'snes' || kind === 'n64' || kind === 'gb') && <SpineFace release={pulled.release} region={region} src={japan || longSpine ? null : spineSrc} />}
              {/* PS2 : la rainure où l'on glisse les doigts pour ouvrir le boîtier */}
              {kind === 'ps2' && <span className="cv-notch" />}
              <span className="cv-gloss" />
            </div>
            <div className="cv-face cv-edge cv-top" style={face({ width: w - 2 * round, left: round, height: d, top: (h - d) / 2, transform: `rotateX(90deg) translateZ(${h / 2}px)` })}>
              {/* Nintendo 64 (Europe, Amérique) : le nom de la console en grand, en blanc, sur le long
                  côté du dessus (texte simple, à la place du logo) */}
              {(format === 'n64' || format === 'n64-us') && !longSpine && <span className="cv-edge-label">NINTENDO 64</span>}
              {longSpine && (
                <span className="cv-long-spine is-turned" style={{ width: d, height: w - 2 * round, ['--spine-w' as string]: `${d}px` } as CSSProperties}>
                  <SpineFace release={pulled.release} src={spineSrc} />
                </span>
              )}
              {/* PS1 Europe : « PlayStation » moulé dans l'acrylique, au dessus et au dessous */}
              {format === 'ps1-pal' && <span className="cv-edge-label">PlayStation</span>}
              {/* Pack avec Multitap : sa grande tranche, celle qu'on voit quand il est rangé debout sur
                  l'étagère (la même que sur l'étagère, tournée d'un quart de tour sur ce côté) */}
              {pack && (
                <span className="cv-long-spine" style={{ width: d, height: w - 2 * round, ['--spine-w' as string]: `${d}px` } as CSSProperties}>
                  <SpineFace release={pulled.release} region={region} />
                </span>
              )}
            </div>
            <div className="cv-face cv-edge cv-bottom" style={face({ width: w - 2 * round, left: round, height: d, top: (h - d) / 2, transform: `rotateX(-90deg) translateZ(${h / 2}px)` })}>
              {/* Pack avec Multitap : l'illustration continue sur ce côté, et l'adaptateur nommé (texte simple) */}
              {pack && <span className="cv-edge-label">+ Multi Tap</span>}
              {format === 'ps1-pal' && <span className="cv-edge-label">PlayStation</span>}
            </div>
            {round > 0 && cornerFacets(w, h, round).map((c, i) => (
              <div key={i} className="cv-face cv-round" style={face({ width: facet, height: d, left: (w - facet) / 2, top: (h - d) / 2,
                transform: `translate(${c.x}px, ${c.y}px) rotateZ(${c.angle}deg) rotateX(90deg) translateZ(${round * Math.cos(Math.PI / 8)}px)` })} />
            ))}
          </div>
        </div>
      </div>
      <div className="cv-info">
        <h2>{title}</h2>
        <p className="muted small">{pulled.meta}</p>
        <p className="cv-hint small">{tr('Glisse sur le boîtier pour le faire tourner')}</p>
        <div className="actions">
          <button type="button" className="button" onClick={() => { cancelAnimationFrame(spin.current); setTurn(0, Math.round(angle.current.y / 180) * 180 + 180, true); }}>
            {tr('Retourner')}
          </button>
          {pulled.gameHref && <Link to={pulled.gameHref} className="button button-primary">{tr('Voir la fiche')}</Link>}
          {onPropose && <button type="button" className="button" onClick={() => { closing.current = true; dialog.current?.close(); onClose(); onPropose(); }}>{tr('Proposer ma photo')}</button>}
          {onEdit && <button type="button" className="button" onClick={() => { closing.current = true; dialog.current?.close(); onClose(); onEdit(); }}>{tr('Modifier')}</button>}
          <button type="button" className="button" onClick={close}>{tr('Fermer')}</button>
        </div>
      </div>
    </dialog>
  );
}
