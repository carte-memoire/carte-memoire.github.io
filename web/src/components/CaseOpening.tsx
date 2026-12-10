import { useEffectEvent, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { DiscFace, discMedia, type DiscLabel } from './Disc';
import { CASE_MM, PS1_PAL_FACE, PS1_PAL_FACE_VARS } from './CaseViewer';
import { obiColors, SpineFace } from './Spine';
import { isDoubleCase } from '../lib/cases';
import { collectionTarget, receiveInCollection } from '../lib/fly';
import { prefersReducedMotion } from '../lib/motion';

// Une version vient d'entrer dans la collection : on range le jeu. Son boîtier fermé (celui de
// cette version : format de sa région, sa jaquette) arrive de la droite au centre de l'écran,
// s'ouvre comme un livre (charnière à gauche), le CD arrive du bas à gauche et se pose sur sa
// rosace ; le boîtier se referme, se tourne sur la tranche comme sur une étagère et file vers
// l'onglet « Ma collection », qui s'éclaire. Rien n'est bloqué : un clic, une touche, la molette
// ou un changement de page l'effacent aussitôt (en 0,15 s), et l'onglet s'éclaire quand même.
// Boîtiers dessinés d'après les modèles officiels, aux mesures du boîtier 3D (CASE_MM) :
//   PS1 Europe (PAL) : la charnière noire, avec « PlayStation » moulé, est fixée à la base ; le
//     couvercle en acrylique, une coque peu profonde, bascule à plat sur un axe à 5 mm du bord et à
//     mi-épaisseur, et se pose à côté de la base ;
//   PS1 Amérique du Nord et Japon : boîtier CD classique ; le couvercle pivote sur son bord
//     gauche, la bande de la charnière (alvéoles, nervures) reste sur la base. Au Japon, l'obi
//     glisse vers la gauche avant l'ouverture et revient après la fermeture ;
//   PS1 sur plusieurs disques (lib/cases.ts, isDoubleCase) : en Europe, un jeu à 2 disques garde le
//     boîtier PAL, un second plateau noir clipsé au dos de la jaquette avant (disque 1 dans le
//     couvercle, disque 2 dans la base ; photos de l'utilisateur) ; sinon le boîtier double
//     (« fatbox », mêmes formes dans les trois régions) : coque avant, plateau central noir à deux
//     faces, coque arrière, sur la même charnière. Ouvert, disque 1 dans la coque avant, disque 2 sur
//     le plateau ; le plateau bascule sur la coque avant : disque 3 sur son autre face, disque 4 dans
//     la coque arrière (photos de Final Fantasy VIII, PAL et américain). Boîtier double à 1 ou 2
//     disques (Metal Gear Solid, jeux américains et japonais à 2 disques) : pas de plateau central,
//     disque 1 dans la coque avant, disque 2 dans la coque arrière (l'utilisateur ; placesOf) ;
//   PS2 : boîtier DVD (bleu en Europe, noir ailleurs), le couvercle pivote sur la tranche.
// (Sans le logo PlayStation moulé : c'est une marque.)
type Format = 'ps1-pal' | 'ps1-us' | 'ps1-jp' | 'ps1-double' | 'ps2' | 'ps2-us' | 'ps2-jp';

function formatOf(platform: string, zone: string | null | undefined, release?: { media_count?: number | null; case_format?: string | null }): Format | null {
  if (platform === 'PS1') {
    if (release && isDoubleCase(platform, zone, release.media_count, release.case_format)) return 'ps1-double';
    return zone === 'NTSC-U' ? 'ps1-us' : zone === 'NTSC-J' ? 'ps1-jp' : 'ps1-pal';
  }
  if (platform === 'PS2') return zone === 'NTSC-U' ? 'ps2-us' : zone === 'NTSC-J' ? 'ps2-jp' : 'ps2';
  return null;
}

// La face, en fractions de la largeur (et de la hauteur pour le haut et le bas de la jaquette),
// comme le boîtier 3D (styles.css, .cv-ps1-*) : la bande de la charnière, fixée à la base ; le
// bord gauche du couvercle ; la jaquette (gauche, droite, haut et bas) ; l'axe du couvercle, en
// mm depuis le bord gauche du boîtier
// Les deux coques, en part de l'épaisseur : lidDepth, les rabats du couvercle (en haut, en bas et côté
// ouverture) ; baseDepth, les bords de la base ; inset, le retrait des bords de la base (mm) quand ceux
// du couvercle passent par-dessus. PS1 Europe (l'utilisateur, boîtiers en main) : le couvercle recouvre
// la base comme une boîte, ses rabats font presque toute l'épaisseur et s'enclenchent (le clic) sur
// les tout petits rebords de la base. La charnière noire, elle, fait
// toute l'épaisseur : c'est un bloc du plateau noir, affleurant la face (photos de boîtiers PAL vides)
interface Face { hinge: number; lid: number; inlay: [number, number, number]; pivot: number; lidDepth: number; baseDepth: number; inset: number }
// PS1 PAL : la face mesurée, la même que celle du boîtier 3D (PS1_PAL_FACE, CaseViewer.tsx)
const JEWEL_PAL: Face = {
  hinge: PS1_PAL_FACE.band, lid: PS1_PAL_FACE.lid, inlay: [PS1_PAL_FACE.inlayLeft, PS1_PAL_FACE.inlayRight, PS1_PAL_FACE.rim],
  pivot: 5, lidDepth: 0.9, baseDepth: 0.12, inset: 1.2,
};
// PS2 (mesures de l'utilisateur) : le recto de la jaquette, 129,75 × 183 mm sur la face de 135 × 190,
// part du bord de la tranche et laisse 5,25 mm de plastique côté ouverture, 3,5 en haut et en bas
const DVD: Face = { hinge: 0, lid: 0, inlay: [0, 0.039, 0.0184], pivot: 0, lidDepth: 0.12, baseDepth: 0.88, inset: 0 };
const FACE: Record<Format, Face> = {
  'ps1-pal': JEWEL_PAL,
  'ps1-us': { hinge: 0.085, lid: 0, inlay: [0.085, 0.02, 0.02], pivot: 0, lidDepth: 0.33, baseDepth: 0.67, inset: 0 },
  'ps1-jp': { hinge: 0.095, lid: 0, inlay: [0.12, 0.022, 0.038], pivot: 0, lidDepth: 0.33, baseDepth: 0.67, inset: 0 },
  // Boîtier double : pas de bande de charnière sur la face (ses charnières sont aux coins, côté
  // tranche), la jaquette sous toute la face ; deux coques peu profondes (28 % de l'épaisseur chacune),
  // le plateau central entre les deux (le reste)
  'ps1-double': { hinge: 0, lid: 0, inlay: [0.016, 0.016, 0.016], pivot: 0, lidDepth: 0.28, baseDepth: 0.28, inset: 0 },
  ps2: DVD, 'ps2-us': DVD, 'ps2-jp': DVD,
};
// L'obi japonais : son rabat couvre 13 % de la face (styles.css, .cv-obi)
const OBI_W = 0.13;
const TILT = 22;
// Le téton de la charnière (PS1 Europe) : rayon du bout arrondi des bras du couvercle, en mm
const PIN = 1.8;
// Découpes en quart de cercle aux coins du plateau central du boîtier double (rayon, en mm)
const TRAY_CUT = 14;

// La place de chaque disque : la base, le couvercle (son plateau), le dessus ou le dessous du plateau
// central (boîtier double). Plus de disques que de places : les derniers s'empilent sur la dernière
type Place = 'base' | 'lid' | 'front' | 'back';
// Avec 1 ou 2 disques, pas de plateau central, même dans le boîtier double (l'utilisateur) : le disque 1
// dans le couvercle, le dernier à la place habituelle, dans la base
function placesOf(format: Format, count: number): Place[] {
  if (!format.startsWith('ps1')) return ['base'];
  if (format === 'ps1-double' && count >= 3) return count === 3 ? ['lid', 'front', 'back'] : ['lid', 'front', 'back', 'base'];
  return count <= 1 ? ['base'] : ['lid', 'base'];
}

export function hasCase(platform: string | undefined): boolean {
  return Boolean(platform && formatOf(platform, null) && discMedia(platform));
}

export interface Opening {
  platform: string;
  zone?: string | null;
  // Recto de la version, et sa vraie tranche (scan) s'il y en a une
  src: string;
  spineSrc?: string | null;
  // Pour la tranche dessinée (sans scan) et l'obi
  release: Parameters<typeof SpineFace>[0]['release'];
  // PS1 japonaise : l'exemplaire a-t-il son obi ? Sans réponse : oui, comme vendu
  spineCard?: boolean | null;
  // Les disques de la version, dans l'ordre : chacun à sa place dans le boîtier (placesOf)
  discs: DiscLabel[];
}

export function CaseOpening({ opening, onDone }: { opening: Opening; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const finish = useEffectEvent(() => onDone());

  // Les mesures, une fois pour toutes au lancement (un nouveau rendu de la page ne relance rien)
  const { format, kind, face, obi, japan, k, w, h, d, pivot, lidLeft, size, disc, places } = useMemo(() => {
    const format = formatOf(opening.platform, opening.zone, opening.release) ?? 'ps1-pal';
    const kind = format.startsWith('ps1') ? 'jewel' : 'dvd';
    const face = FACE[format];
    const mm = CASE_MM[format];
    // Le boîtier ouvert (couvercle posé à gauche de l'axe) doit tenir dans l'écran
    const k = Math.min((window.innerHeight * 0.42) / mm.h, 340 / mm.h, (window.innerWidth - 40) / (2 * mm.w - 2 * face.pivot));
    const [w, h] = [mm.w * k, mm.h * k];
    // Le disque (12 cm) : au centre de la jaquette (PS1), en bas du boîtier DVD (PS2)
    const size = 120 * k;
    const [inL, inR] = face.inlay;
    const places = placesOf(format, opening.discs.length);
    const japan = format === 'ps1-jp' || (format === 'ps1-double' && opening.zone === 'NTSC-J');
    return {
      format, kind, face, k, w, h, d: Math.max(6, mm.d * k), pivot: face.pivot * k, lidLeft: face.lid * w, size, japan,
      // Chaque disque : sa place, et combien de disques sont déjà dessous (pile)
      places: opening.discs.map((_, i) => ({ place: places[Math.min(i, places.length - 1)], stack: Math.max(0, i - places.length + 1) })),
      obi: japan && opening.spineCard !== false,
      disc: kind === 'jewel' ? { x: ((inL + 1 - inR) / 2) * w, y: h / 2 } : { x: w / 2, y: h * 0.935 - size / 2 },
    };
  }, [opening]);
  const [inL, inR, inTB] = face.inlay;
  // Boîtier double : les épaisseurs de la coque avant, de la coque arrière et du plateau central, et
  // le bord gauche du plateau (au bord du boîtier : pas de bande de charnière). Sans disque sur le
  // plateau central (1 ou 2 disques), pas de plateau : la coque arrière prend toute la place
  const double = format === 'ps1-double';
  const centre = double && places.some((p) => p.place === 'front' || p.place === 'back');
  const lidD = d * face.lidDepth;
  const baseD = double && !centre ? d - lidD : d * face.baseDepth;
  const trayD = d - lidD - baseD;
  const trayLeft = face.hinge * w;
  // Un plateau dans le couvercle (2 disques ou plus) : il cache le dos du livret
  const lidTray = places.some((p) => p.place === 'lid');

  useLayoutEffect(() => {
    const scene = root.current;
    const travel = scene?.querySelector<HTMLElement>('.case-travel');
    const box = scene?.querySelector<HTMLElement>('.case-box');
    const lid = scene?.querySelector<HTMLElement>('.case-lid');
    const target = collectionTarget();
    if (!scene || !travel || !box || !lid || !target || prefersReducedMotion()) {
      finish();
      return;
    }
    // Le déroulé, en millisecondes
    const arrive = 520;
    const open = obi ? arrive + 260 : arrive - 40;
    const discIn = open + 360;
    // Les disques des places visibles à l'ouverture arrivent d'abord, l'un après l'autre ; ceux du
    // dessous du plateau central et de la coque arrière attendent qu'il ait basculé sur le couvercle
    const late = (place: Place) => place === 'back' || (centre && place === 'base');
    const starts: number[] = [];
    const early = places.flatMap((p, i) => (late(p.place) ? [] : [i]));
    const after = places.flatMap((p, i) => (late(p.place) ? [i] : []));
    early.forEach((i, j) => { starts[i] = discIn + j * 160; });
    const flip = after.length ? (early.length ? discIn + (early.length - 1) * 160 + 820 : discIn) : null;
    after.forEach((i, j) => { starts[i] = flip! + 500 + j * 160; });
    const landed = Math.max(...starts.map((t) => t + 700));
    // Le plateau revient sur la coque arrière avant que le couvercle se referme
    const unflip = flip === null ? null : landed + 180;
    const close = unflip === null ? landed + 200 : unflip + 500;
    const shut = close + 340;
    const depart = obi ? shut + 300 : shut + 60;
    const total = depart + 640;
    const at = (ms: number) => Math.min(1, ms / total);
    const options: KeyframeAnimationOptions = { duration: total, fill: 'forwards' };

    // Ouvert, le boîtier glisse vers la droite pour rester centré (le couvercle se pose à gauche)
    const shift = w / 2 - pivot;
    const flat = `translateX(0px) rotateX(0deg) scale(1)`;
    const tilted = `translateX(${shift}px) rotateX(${TILT}deg) scale(1)`;
    // Le départ : vers l'icône de l'onglet, en arc, de plus en plus petit (on voit la tranche)
    const to = target.icon.getBoundingClientRect();
    const dx = to.left + to.width / 2 - window.innerWidth / 2;
    const dy = to.top + to.height / 2 - window.innerHeight / 2;
    const end = Math.max(0.05, (to.height * 1.5) / h);
    const lift = -(50 + Math.abs(dx) * 0.08);
    const enter = window.innerWidth / 2 + w;
    // La place de chaque disque dans le boîtier, mesurée avant que le boîtier ne parte à droite ; celle
    // du couvercle et du dessous du plateau, mesurée fermée, sera de l'autre côté de la charnière
    const edge = box.getBoundingClientRect().left + pivot;
    const slots = [...scene.querySelectorAll<HTMLElement>('.case-disc-x')].map((slot) => {
      const rest = slot.getBoundingClientRect();
      const i = Number(slot.dataset.disc);
      const center = rest.left + rest.width / 2;
      return { slot, rest, i, x: slot.dataset.flip ? 2 * edge - center : center };
    });

    const animations = [
      travel.animate([
        { transform: `translate3d(${enter}px, 0px, 0px) rotateY(-24deg) scale(0.94)`, offset: 0, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' },
        { transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) scale(1)', offset: at(arrive) },
        { transform: 'translate3d(0px, 0px, 0px) rotateY(0deg) scale(1)', offset: at(depart), easing: 'cubic-bezier(0.45, 0, 0.4, 1)' },
        { transform: 'translate3d(0px, -8px, 0px) rotateY(90deg) scale(0.92)', offset: at(depart + 260), easing: 'cubic-bezier(0.3, 0, 0.6, 0.6)' },
        { transform: `translate3d(${dx * 0.4}px, ${dy * 0.4 + lift}px, 0px) rotateY(90deg) scale(${Math.max(end, 0.6)})`, offset: at(depart + 440), easing: 'cubic-bezier(0.5, 0, 0.9, 0.5)' },
        { transform: `translate3d(${dx}px, ${dy}px, 0px) rotateY(90deg) scale(${end})` },
      ], options),
      box.animate([
        { transform: flat, offset: 0 },
        { transform: flat, offset: at(open), easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
        { transform: tilted, offset: at(open + 440) },
        { transform: tilted, offset: at(close), easing: 'cubic-bezier(0.5, 0, 0.6, 1)' },
        // Le « clac » de la fermeture : le boîtier se tasse à peine, puis se remet à plat
        { transform: `translateX(0px) rotateX(${TILT * 0.35}deg) scale(0.985)`, offset: at(shut), easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
        { transform: flat, offset: at(shut + 110) },
        { transform: flat },
      ], options),
      // Le couvercle bascule à plat (180°), sur un axe à mi-épaisseur : ouvert, il pose face contre
      // la table à côté de la base, comme un vrai boîtier ; il se referme d'un coup
      lid.animate([
        { transform: `translateZ(${d}px) rotateY(0deg)`, offset: 0 },
        { transform: `translateZ(${d}px) rotateY(0deg)`, offset: at(open + 40), easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
        { transform: `translateZ(${d}px) rotateY(-180deg)`, offset: at(open + 460) },
        { transform: `translateZ(${d}px) rotateY(-180deg)`, offset: at(close), easing: 'cubic-bezier(0.55, 0, 0.85, 0.35)' },
        { transform: `translateZ(${d}px) rotateY(0deg)`, offset: at(shut) },
        { transform: `translateZ(${d}px) rotateY(0deg)` },
      ], options),
      // Fondu à l'arrivée dans l'onglet (sur la scène : une opacité sur le boîtier l'aplatirait)
      scene.animate([{ opacity: 1 }, { opacity: 1, offset: at(total - 90) }, { opacity: 0 }], options),
    ];

    // L'obi glisse vers la gauche avant l'ouverture, et revient une fois le boîtier fermé
    const band = scene.querySelector<HTMLElement>('.case-obi');
    if (band) {
      const away = `translateZ(${d + 1}px) translateX(${-(w * OBI_W + 36)}px)`;
      const home = `translateZ(${d + 1}px) translateX(0px)`;
      animations.push(band.animate([
        { transform: home, opacity: 1, offset: 0 },
        { transform: home, opacity: 1, offset: at(arrive), easing: 'cubic-bezier(0.5, 0, 0.5, 1)' },
        { transform: away, opacity: 0, offset: at(arrive + 260) },
        { transform: away, opacity: 0, offset: at(shut + 20), easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
        { transform: home, opacity: 1, offset: at(shut + 280) },
        { transform: home, opacity: 1 },
      ], options));
    }

    // Les disques arrivent du bas à gauche de l'écran, l'un après l'autre. Ils volent au-dessus de
    // tout le boîtier ouvert (plus haut que le bord relevé du couvercle, qui ne pose pas tout à
    // fait à plat), glissent en courbe jusqu'au-dessus de leur place, en tournant, puis descendent
    // presque à la verticale dans la cuvette et s'y posent (un léger tassement)
    const high = d + w * 0.25 + 24;
    slots.forEach(({ slot, rest, i, x }) => {
      const lane = slot.querySelector<HTMLElement>('.case-disc-y');
      const height = slot.querySelector<HTMLElement>('.case-disc-z');
      const spin = slot.querySelector<HTMLElement>('.case-disc');
      if (!lane || !height || !spin || starts[i] === undefined) return;
      const start = starts[i];
      const over = start + 560;
      const land = start + 700;
      // Empilé sur un autre disque (plus de disques que de places) : un peu plus haut
      const rise = 2 + places[i].stack * 3;
      const fromX = -rest.width * 0.7 - (x + shift);
      const fromY = (window.innerHeight + rest.height * 0.4 - (rest.top + rest.height / 2)) / Math.cos((TILT * Math.PI) / 180);
      animations.push(
        slot.animate([
          { transform: `translateX(${fromX}px)`, offset: 0 },
          { transform: `translateX(${fromX}px)`, offset: at(start), easing: 'cubic-bezier(0.4, 0.1, 0.3, 1)' },
          { transform: 'translateX(0px)', offset: at(over) },
          { transform: 'translateX(0px)' },
        ], options),
        lane.animate([
          { transform: `translateY(${fromY}px)`, offset: 0 },
          { transform: `translateY(${fromY}px)`, offset: at(start), easing: 'cubic-bezier(0.2, 0.85, 0.35, 1)' },
          { transform: 'translateY(0px)', offset: at(over) },
          { transform: 'translateY(0px)' },
        ], options),
        height.animate([
          { transform: `translateZ(${high}px)`, offset: 0 },
          { transform: `translateZ(${high}px)`, offset: at(start + 480), easing: 'cubic-bezier(0.45, 0, 0.35, 1)' },
          { transform: `translateZ(${rise + 8}px)`, offset: at(land), easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
          { transform: `translateZ(${rise}px)`, offset: at(land + 110) },
          { transform: `translateZ(${rise}px)` },
        ], options),
        // Invisible jusqu'à son départ : posé dans le couvercle ou sur le plateau, il tourne avec eux
        // pendant qu'ils s'ouvrent ou basculent, et passerait devant l'écran
        spin.animate([{ opacity: 0 }, { opacity: 0, offset: at(start) }, { opacity: 1, offset: Math.min(1, at(start + 30)) }, { opacity: 1 }], options),
        spin.animate([
          { transform: 'rotate(-420deg) scale(1)', offset: 0 },
          { transform: 'rotate(-420deg) scale(1)', offset: at(start), easing: 'cubic-bezier(0.25, 0.6, 0.3, 1)' },
          { transform: 'rotate(0deg) scale(1)', offset: at(start + 620) },
          { transform: 'rotate(0deg) scale(1.02)', offset: at(land), easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
          { transform: 'rotate(0deg) scale(1)', offset: at(land + 110) },
          { transform: 'rotate(0deg) scale(1)' },
        ], options),
      );
    });

    // Boîtier double : le plateau central bascule sur le couvercle ouvert (même charnière, à
    // mi-épaisseur), puis revient avant la fermeture
    const tray = scene.querySelector<HTMLElement>('.case-tray');
    if (tray && flip !== null && unflip !== null) {
      const down = `translateZ(${baseD}px) rotateY(0deg)`;
      const over = `translateZ(${baseD}px) rotateY(-180deg)`;
      animations.push(tray.animate([
        { transform: down, offset: 0 },
        { transform: down, offset: at(flip), easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
        { transform: over, offset: at(flip + 460) },
        { transform: over, offset: at(unflip), easing: 'cubic-bezier(0.45, 0, 0.25, 1)' },
        { transform: down, offset: at(unflip + 420) },
        { transform: down },
      ], options));
    }

    // Interrompu (clic, touche, molette, glissé du doigt) : tout s'arrête là et s'efface en
    // 0,15 s ; le geste agit normalement sur la page, et l'onglet s'éclaire quand même
    let state: 'running' | 'stopped' | 'done' = 'running';
    const begun = performance.now();
    const stop = () => {
      if (state !== 'running') return;
      state = 'stopped';
      for (const a of animations) a.pause();
      receiveInCollection(target.link);
      scene.animate([{ opacity: getComputedStyle(scene).opacity }, { opacity: 0 }], { duration: 150, fill: 'forwards' })
        .finished.then(() => finish(), () => undefined);
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true });
    Promise.all(animations.map((a) => a.finished)).then(() => {
      if (state !== 'running') return;
      state = 'done';
      receiveInCollection(target.link);
      finish();
    }, () => undefined);

    return () => {
      for (const type of events) window.removeEventListener(type, stop, { capture: true });
      // Changement de page en cours de route : la scène, figée là où elle en était (styles posés
      // par le DOM, que la politique de sécurité du site autorise), est remise dans la page une
      // fois retirée par React, et s'efface en 0,15 s ; l'onglet, qui reste, s'éclaire
      if (state === 'running' && performance.now() - begun > 150) {
        const opacity = getComputedStyle(scene).opacity;
        for (const a of animations) {
          a.pause();
          try { a.commitStyles(); } catch { /* scène déjà retirée */ }
        }
        queueMicrotask(() => {
          document.body.append(scene);
          scene.animate([{ opacity }, { opacity: 0 }], { duration: 150, fill: 'forwards' }).finished.finally(() => scene.remove());
        });
        receiveInCollection(target.link);
      }
      state = 'done';
      for (const a of animations) a.cancel();
    };
  }, [opening, w, h, d, pivot, obi, places, centre, baseD]);

  const blackDvd = kind === 'dvd' && format !== 'ps2';
  const media = discMedia(opening.platform)!;
  const region = opening.zone === 'NTSC-U' ? 'us' : opening.zone === 'NTSC-J' ? 'jp' : undefined;
  // Au Japon, la vraie tranche est celle de l'obi : sans obi, la tranche dessinée
  const spineSrc = japan && !obi ? null : opening.spineSrc;
  const vars = {
    ['--depth' as string]: `${d}px`, ['--lid-depth' as string]: `${lidD}px`, ['--base-depth' as string]: `${baseD}px`, ['--wall-inset' as string]: `${face.inset * k}px`,
    ['--tray-depth' as string]: `${trayD}px`, ['--cut' as string]: `${TRAY_CUT * k}px`,
    ['--hinge-z' as string]: `${format === 'ps1-pal' ? d : double ? d - lidD : baseD}px`, ['--case-w' as string]: `${w}px`, ['--case-h' as string]: `${h}px`,
    ['--spine-w' as string]: `${d}px`, ['--spine-wall' as string]: `${1.5 * k}px`, ...PS1_PAL_FACE_VARS,
  } as CSSProperties;
  // La cuvette d'un disque (sa rosace au centre), à `x` du bord gauche de la pièce qui la porte
  const well = (x: number) => (
    <span className="case-well" style={{ left: x - size * 0.52, top: disc.y - size * 0.52, width: size * 1.04, height: size * 1.04, margin: 0 }}>
      <span className="case-hub" />
    </span>
  );
  // Les disques d'une place, posés dans la pièce qui les porte (`left` : son bord gauche dans le
  // boîtier). Couvercle et dessous du plateau : retournés avec eux, leur repère est retourné une
  // seconde fois (rotateY), et les disques y volent comme dans la base
  const discsIn = (place: Place, left: number) => opening.discs.map((label, i) => (places[i].place !== place ? null : (
    <div key={i} className="case-slot" style={{ left: disc.x - left - size / 2, top: disc.y - size / 2, width: size, height: size,
      transform: place === 'lid' || place === 'back' ? 'rotateY(180deg)' : place === 'front' ? `translateZ(${trayD}px)` : undefined }}>
      <div className="case-disc-x" data-disc={i} data-flip={place === 'lid' || place === 'back' ? '1' : undefined}>
        <div className="case-disc-y"><div className="case-disc-z">
          <div className={`case-disc media-disc-${media}`}><DiscFace media={media} label={label} /></div></div>
        </div>
      </div>
    </div>
  )));
  return createPortal(
    <div ref={root} className="case-fly" aria-hidden="true">
      <div className="case-travel" style={{ left: (window.innerWidth - w) / 2, top: (window.innerHeight - h) / 2, width: w, height: h }}>
        <div className={`case-box case-${kind} case-${format}${blackDvd ? ' case-dvd-black' : ''}${double && region ? ` case-double-${region}` : ''}`} style={vars}>
          <div className="case-base">
            {kind === 'dvd' && !blackDvd && <span className="case-memory"><span className="case-memory-slot" /><span>MEMORY CARD<br />HOLDER</span></span>}
            {kind === 'jewel' ? well(disc.x) : <span className="case-well"><span className="case-hub" /></span>}
            {/* Les parois : la base a une épaisseur, le couvercle repose dessus ; à gauche, la tranche */}
            <span className="case-wall case-wall-top" />
            <span className="case-wall case-wall-bottom" />
            <span className="case-wall case-wall-right" />
            <span className="case-wall case-wall-left case-spine">
              {spineSrc ? <img src={spineSrc} alt="" /> : <SpineFace release={opening.release} region={region} />}
            </span>
          </div>
          {/* PS1 : la bande de la charnière, fixée à la base (elle ne bouge pas à l'ouverture) ;
              en Europe, noire, avec « PlayStation » moulé, et ses parois */}
          {face.hinge > 0 && (
            <div className="case-hinge" style={{ width: face.hinge * w }}>
              <span className="case-hinge-top">{format === 'ps1-pal' && <span className="case-hinge-text">PlayStation</span>}</span>
              {format === 'ps1-pal' && <><span className="case-hinge-wall case-hinge-wall-top" /><span className="case-hinge-wall case-hinge-wall-bottom" /></>}
            </div>
          )}
          {discsIn('base', 0)}
          {/* Boîtier double : le plateau central, noir, deux faces (un disque sur chacune), ses parois
              striées et ses découpes en quart de cercle aux coins ; posé sur la coque arrière, il
              bascule sur la même charnière que le couvercle (axe à mi-épaisseur) */}
          {centre && (
            <div className="case-tray" style={{ left: trayLeft, width: w - trayLeft, transformOrigin: `${pivot - trayLeft}px 50% ${d / 2 - baseD}px` }}>
              <div className="case-tray-face case-tray-front">{well(disc.x - trayLeft)}</div>
              <div className="case-tray-face case-tray-back">{well(w - disc.x)}</div>
              <span className="case-tray-wall case-tray-wall-top" />
              <span className="case-tray-wall case-tray-wall-bottom" />
              <span className="case-tray-wall case-tray-wall-right" />
              {discsIn('front', trayLeft)}
              {discsIn('back', trayLeft)}
            </div>
          )}
          <div className="case-lid" style={{ left: lidLeft, width: w - lidLeft, ['--pin-r' as string]: `${PIN * k}px`, transformOrigin: `${pivot - lidLeft}px 50% ${-d / 2}px` }}>
            <div className="case-lid-front">
              {/* PS1 Europe : la languette d'acrylique du couvercle passe aussi, en haut et en bas, sur
                  la bande noire (jusqu'au bord gauche du boîtier) */}
              {format === 'ps1-pal' && ['top', 'bottom'].map((side) => (
                <span key={side} className={`case-lid-tab case-lid-tab-${side}`} style={{ left: -lidLeft, width: lidLeft }} />
              ))}
              <img className="case-inlay" src={opening.src} alt="" draggable={false}
                style={{ left: inL * w - lidLeft, top: inTB * h, width: (1 - inL - inR) * w, height: (1 - 2 * inTB) * h }} />
            </div>
            <div className="case-lid-back">
              {/* Le livret reste pris dans le couvercle : vu de l'intérieur, son dos (une feuille blanche),
                  à la même place que la jaquette, de l'autre côté (le couvercle est retourné) */}
              {kind === 'jewel' && !lidTray && <span className="case-booklet" style={{ left: inR * w, top: inTB * h, width: (1 - inL - inR) * w, height: (1 - 2 * inTB) * h }} />}
              {/* Un disque dans le couvercle : le plateau noir clipsé par-dessus le livret (boîtier PAL à
                  2 disques), ou celui de la coque avant (boîtier double) */}
              {lidTray && <span className="case-lid-tray">{well(w - disc.x)}</span>}
              <span className="case-clip case-clip-top" /><span className="case-clip case-clip-bottom" />
            </div>
            {discsIn('lid', lidLeft)}
            {/* La tranche du couvercle, côté ouverture : visible quand il pivote */}
            <span className="case-lid-edge" />
            {/* PS1 Europe : « PlayStation » moulé au milieu des bords du dessus et du dessous (centré sur
                tout le boîtier, bande comprise) */}
            {(['top', 'bottom'] as const).map((side) => (
              <span key={side} className={`case-lid-wall case-lid-wall-${side}`}>
                {format === 'ps1-pal' && <span className="case-edge-label" style={{ left: -lidLeft }}>PlayStation</span>}
              </span>
            ))}
            {/* PS1 Europe : les bras du couvercle (la même pièce que lui), sur toute la hauteur de la
                charnière noire, par-dessus elle, tournent autour du téton, sur l'axe (5 mm du bord,
                mi-épaisseur) */}
            {format === 'ps1-pal' && ['top', 'bottom'].map((side) => (
              <span key={side} className={`case-lid-knuckle case-lid-knuckle-${side}`}
                style={{ left: pivot - lidLeft - PIN * k, width: lidLeft - pivot + PIN * k, height: d * face.lidDepth }} />
            ))}
          </div>
          {obi && (
            <span className="case-obi" style={{ width: OBI_W * w, ...obiColors(opening.release.local_title) }}>
              <span className="case-obi-label">NTSC J</span><span className="case-obi-title">{opening.release.local_title}</span>
            </span>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
