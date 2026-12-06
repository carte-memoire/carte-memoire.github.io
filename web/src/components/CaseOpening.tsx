import { useEffectEvent, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { DiscFace, discMedia, type DiscLabel } from './Disc';
import { CASE_MM, PS1_PAL_FACE, PS1_PAL_FACE_VARS } from './CaseViewer';
import { obiColors, SpineFace } from './Spine';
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
//   PS2 : boîtier DVD (bleu en Europe, noir ailleurs), le couvercle pivote sur la tranche.
// (Sans le logo PlayStation moulé : c'est une marque.)
type Format = 'ps1-pal' | 'ps1-us' | 'ps1-jp' | 'ps2' | 'ps2-us' | 'ps2-jp';

function formatOf(platform: string, zone: string | null | undefined): Format | null {
  if (platform === 'PS1') return zone === 'NTSC-U' ? 'ps1-us' : zone === 'NTSC-J' ? 'ps1-jp' : 'ps1-pal';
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
const DVD: Face = { hinge: 0, lid: 0, inlay: [0, 0, 0], pivot: 0, lidDepth: 0.12, baseDepth: 0.88, inset: 0 };
const FACE: Record<Format, Face> = {
  'ps1-pal': JEWEL_PAL,
  'ps1-us': { hinge: 0.085, lid: 0, inlay: [0.085, 0.02, 0.02], pivot: 0, lidDepth: 0.33, baseDepth: 0.67, inset: 0 },
  'ps1-jp': { hinge: 0.095, lid: 0, inlay: [0.12, 0.022, 0.038], pivot: 0, lidDepth: 0.33, baseDepth: 0.67, inset: 0 },
  ps2: DVD, 'ps2-us': DVD, 'ps2-jp': DVD,
};
// L'obi japonais : son rabat couvre 13 % de la face (styles.css, .cv-obi)
const OBI_W = 0.13;
const TILT = 22;
// Le téton de la charnière (PS1 Europe) : rayon du bout arrondi des bras du couvercle, en mm
const PIN = 1.8;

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
  // Les disques de la version, dans l'ordre (aujourd'hui le CD 1 seulement ; plusieurs : à venir)
  discs: DiscLabel[];
}

export function CaseOpening({ opening, onDone }: { opening: Opening; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const finish = useEffectEvent(() => onDone());

  // Les mesures, une fois pour toutes au lancement (un nouveau rendu de la page ne relance rien)
  const { format, kind, face, obi, k, w, h, d, pivot, lidLeft, size, disc } = useMemo(() => {
    const format = formatOf(opening.platform, opening.zone) ?? 'ps1-pal';
    const kind = format.startsWith('ps1') ? 'jewel' : 'dvd';
    const face = FACE[format];
    const mm = CASE_MM[format];
    // Le boîtier ouvert (couvercle posé à gauche de l'axe) doit tenir dans l'écran
    const k = Math.min((window.innerHeight * 0.42) / mm.h, 340 / mm.h, (window.innerWidth - 40) / (2 * mm.w - 2 * face.pivot));
    const [w, h] = [mm.w * k, mm.h * k];
    // Le disque (12 cm) : au centre de la jaquette (PS1), en bas du boîtier DVD (PS2)
    const size = 120 * k;
    const [inL, inR] = face.inlay;
    return {
      format, kind, face, k, w, h, d: Math.max(6, mm.d * k), pivot: face.pivot * k, lidLeft: face.lid * w, size,
      obi: format === 'ps1-jp' && opening.spineCard !== false,
      disc: kind === 'jewel' ? { x: ((inL + 1 - inR) / 2) * w, y: h / 2 } : { x: w / 2, y: h * 0.935 - size / 2 },
    };
  }, [opening]);
  const [inL, inR, inTB] = face.inlay;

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
    const landed = discIn + 700 + (opening.discs.length - 1) * 160;
    const close = landed + 200;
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
    // La place de chaque disque dans le boîtier, mesurée avant que le boîtier ne parte à droite
    const slots = [...scene.querySelectorAll<HTMLElement>('.case-disc-x')].map((slot) => ({ slot, rest: slot.getBoundingClientRect() }));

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
    slots.forEach(({ slot, rest }, i) => {
      const lane = slot.querySelector<HTMLElement>('.case-disc-y');
      const height = slot.querySelector<HTMLElement>('.case-disc-z');
      const spin = slot.querySelector<HTMLElement>('.case-disc');
      if (!lane || !height || !spin) return;
      const start = discIn + i * 160;
      const over = start + 560;
      const land = start + 700;
      const fromX = -rest.width * 0.7 - (rest.left + rest.width / 2 + shift);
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
          { transform: 'translateZ(10px)', offset: at(land), easing: 'cubic-bezier(0.3, 0, 0.3, 1)' },
          { transform: 'translateZ(2px)', offset: at(land + 110) },
          { transform: 'translateZ(2px)' },
        ], options),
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
  }, [opening, w, h, d, pivot, obi]);

  const blackDvd = kind === 'dvd' && format !== 'ps2';
  const media = discMedia(opening.platform)!;
  const region = format.endsWith('-us') ? 'us' : format.endsWith('-jp') ? 'jp' : undefined;
  // Au Japon, la vraie tranche est celle de l'obi : sans obi, la tranche dessinée
  const spineSrc = format === 'ps1-jp' && !obi ? null : opening.spineSrc;
  const vars = {
    ['--depth' as string]: `${d}px`, ['--lid-depth' as string]: `${d * face.lidDepth}px`, ['--base-depth' as string]: `${d * face.baseDepth}px`, ['--wall-inset' as string]: `${face.inset * k}px`,
    ['--hinge-z' as string]: `${format === 'ps1-pal' ? d : d * face.baseDepth}px`, ['--case-w' as string]: `${w}px`, ['--case-h' as string]: `${h}px`,
    ['--spine-w' as string]: `${d}px`, ['--spine-wall' as string]: `${1.5 * k}px`, ...PS1_PAL_FACE_VARS,
  } as CSSProperties;
  return createPortal(
    <div ref={root} className="case-fly" aria-hidden="true">
      <div className="case-travel" style={{ left: (window.innerWidth - w) / 2, top: (window.innerHeight - h) / 2, width: w, height: h }}>
        <div className={`case-box case-${kind} case-${format}${blackDvd ? ' case-dvd-black' : ''}`} style={vars}>
          <div className="case-base">
            {kind === 'dvd' && !blackDvd && <span className="case-memory"><span className="case-memory-slot" /><span>MEMORY CARD<br />HOLDER</span></span>}
            <span className="case-well" style={kind === 'jewel' ? { left: disc.x - size * 0.52, top: disc.y - size * 0.52, width: size * 1.04, height: size * 1.04, margin: 0 } : undefined}>
              <span className="case-hub" />
            </span>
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
          {opening.discs.map((label, i) => (
            <div key={i} className="case-disc-x" style={{ left: disc.x - size / 2, top: disc.y - size / 2, width: size, height: size }}>
              <div className="case-disc-y"><div className="case-disc-z">
                <div className={`case-disc media-disc-${media}`}><DiscFace media={media} label={label} /></div></div>
              </div>
            </div>
          ))}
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
              {kind === 'jewel' && <span className="case-booklet" style={{ left: inR * w, top: inTB * h, width: (1 - inL - inR) * w, height: (1 - 2 * inTB) * h }} />}
              <span className="case-clip case-clip-top" /><span className="case-clip case-clip-bottom" />
            </div>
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
