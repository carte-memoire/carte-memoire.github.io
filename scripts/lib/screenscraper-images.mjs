// =====================================================================
// Règles de l'import des images ScreenScraper (scripts/import-screenscraper-images.mjs)
//
// Fonctions pures, testées (screenscraper-images.test.mjs) :
// - les régions ScreenScraper d'une de nos versions, de la plus précise à la plus large,
//   SANS jamais déborder sur une autre région (une version française ne prend que « fr »,
//   la version européenne de base prend « eu ») ;
// - l'image d'un type (recto, verso, tranche, CD) pour une version ;
// - les régions des disques connus d'un jeu ScreenScraper (noms de fichiers Redump) ;
// - le contrôle du nom : le jeu trouvé est-il bien le nôtre ?
// =====================================================================

import { normalize } from './redump.mjs';

// Nos régions → régions de ScreenScraper (nomcourt de regionsListe.php)
// « europe » = notre version européenne de base → « eu » (Europe, langue non précisée) ;
// un pays → seulement le sien. Belgique, Suisse… : pas de région chez ScreenScraper.
export const SS_REGION = {
  europe: 'eu', 'north-america': 'us', oceania: 'oce', world: 'wor',
  FR: 'fr', DE: 'de', GB: 'uk', ES: 'sp', IT: 'it', NL: 'nl', SE: 'se', PT: 'pt', DK: 'dk', FI: 'fi',
  NO: 'no', PL: 'pl', GR: 'gr', RU: 'ru', AU: 'au', NZ: 'nz', US: 'us', CA: 'ca', BR: 'br',
  JP: 'jp', KR: 'kr', CN: 'cn', TW: 'tw',
};
// Régions larges, essayées avant les pays de la même version (« europe, FR » → eu, puis fr)
const BROAD = new Set(['europe', 'north-america', 'oceania', 'world']);
// Version sans région précisée : celle de sa zone
const ZONE_REGION = { PAL: 'eu', 'NTSC-U': 'us', 'NTSC-J': 'jp' };

// Les quatre images importées : type chez nous, type chez ScreenScraper, format du site.
// Recto 480 × 672 WebP q72 + vignette 240 px (comme les envois des membres, web/src/lib/images.ts,
// et les aperçus des réseaux sociaux, qui lisent mal l'AVIF) ; tranche WebP q80 (petit texte, 4 Ko) ;
// verso et CD en AVIF q45 (2026-12-03 : moitié moins lourds que le WebP q80, texte du verso lisible)
export const IMAGE_KINDS = [
  { type: 'front', media: 'box-2D', label: 'recto', width: 480, height: 672, format: 'webp', quality: 72, thumb: true },
  { type: 'back', media: 'box-2D-back', label: 'verso', width: 1000, height: 1000, format: 'avif', quality: 45 },
  { type: 'spine', media: 'box-2D-side', label: 'tranche', width: 1000, height: 1000, format: 'webp', quality: 80 },
  { type: 'disc', media: 'support-2D', label: 'CD', width: 1000, height: 1000, format: 'avif', quality: 45 },
];

// Régions ScreenScraper d'une version ({ zone, release_region: [{ region: { code } }] }),
// les larges d'abord. [] : rien de sûr (zone inconnue, ou pays sans région chez eux).
export function releaseRegions(release) {
  const codes = (release.release_region ?? []).map((rr) => rr.region?.code).filter(Boolean);
  if (codes.length === 0) return ZONE_REGION[release.zone] ? [ZONE_REGION[release.zone]] : [];
  const ordered = [...codes.filter((c) => BROAD.has(c)), ...codes.filter((c) => !BROAD.has(c))];
  return [...new Set(ordered.map((c) => SS_REGION[c]).filter(Boolean))];
}

// Numéro du disque d'un média (support-2D) : null ou 0 = non précisé
const discNumber = (m) => {
  const n = Number(m.support ?? '');
  return Number.isFinite(n) && n > 0 ? n : null;
};

// Le média d'un type pour une version : la première de ses régions qui en a un, jamais une
// autre. CD : le premier disque (ou un disque non numéroté), jamais seulement le 2e.
export function pickMedia(medias, mediaType, regions) {
  for (const region of regions) {
    const list = medias.filter((m) => m.type === mediaType && m.region === region && m.url);
    if (list.length === 0) continue;
    if (mediaType !== 'support-2D') return list[0];
    const first = list.filter((m) => (discNumber(m) ?? 1) === 1).sort((a, b) => (discNumber(a) ?? 0) - (discNumber(b) ?? 0))[0];
    if (first) return first;
  }
  return null;
}

// Noms Redump des pays (entre parenthèses dans les noms de fichiers) → régions ScreenScraper
const REDUMP_REGION = {
  Japan: 'jp', USA: 'us', Europe: 'eu', France: 'fr', Germany: 'de', Spain: 'sp', Italy: 'it', UK: 'uk',
  Australia: 'au', Netherlands: 'nl', Sweden: 'se', Portugal: 'pt', Denmark: 'dk', Finland: 'fi', Norway: 'no',
  Greece: 'gr', Korea: 'kr', Asia: 'asi', Brazil: 'br', Canada: 'ca', Russia: 'ru', Poland: 'pl', Taiwan: 'tw',
  China: 'cn', World: 'wor',
};

// Régions des disques que ScreenScraper rattache à ce jeu, d'après les noms de fichiers
// (« Namco Museum Vol. 2 (Japan).chd » → jp) : si le disque japonais est déjà rangé sous ce
// jeu, inutile de redemander le jeu avec le code produit de la version japonaise.
export function romRegions(romFilenames) {
  const out = new Set();
  for (const name of romFilenames ?? []) {
    const first = /\(([^)]*)\)/.exec(String(name))?.[1];
    for (const place of (first ?? '').split(/,\s*/)) if (REDUMP_REGION[place]) out.add(REDUMP_REGION[place]);
  }
  return out;
}

// Clé de comparaison d'un titre : sans article en tête ou en queue (« Legend of Dragoon, The »)
const titleKey = (s) => normalize(String(s ?? '').replace(/\s*\(.*$/, '').replace(/^(the|a|an)\s+/i, '').replace(/,\s*(the|a|an)\b/i, ''));
const words = (s) => new Set(String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 2 && !['the', 'of', 'and', 'le', 'la', 'les', 'de', 'des', 'du'].includes(w)));

// Le jeu ScreenScraper porte-t-il l'un de nos titres ? Noms par région et noms de fichiers des
// disques, contre nos titres (jeu et versions). Égalité, inclusion (« Riven » / « Riven: The
// Sequel to Myst ») ou la moitié des mots en commun.
export function namesMatch(theirNames, ourTitles) {
  const theirs = theirNames.map((n) => [titleKey(n), words(n)]).filter(([k]) => k.length >= 2);
  for (const title of ourTitles) {
    const k = titleKey(title);
    if (k.length < 2) continue;
    const w = words(title);
    for (const [tk, tw] of theirs) {
      if (k === tk) return true;
      if (Math.min(k.length, tk.length) >= 4 && (k.includes(tk) || tk.includes(k))) return true;
      const common = [...w].filter((x) => tw.has(x)).length;
      if (w.size && tw.size && common >= 2 && common / Math.min(w.size, tw.size) >= 0.5) return true;
    }
  }
  return false;
}

// Clé de l'image dans le seau R2, et son chemin dans la table image (« r2/ » + clé, lu par
// web/src/lib/imagePaths.ts). Le nom contient l'empreinte de l'image d'origine : un fichier
// ne change jamais de contenu sous le même nom (cache d'un an chez les visiteurs).
export function r2Key(consoleSlug, releaseId, type, md5, format = 'webp') {
  if (!/^[a-f0-9]{8,}$/i.test(String(md5 ?? ''))) throw new Error(`Empreinte md5 invalide : ${md5}`);
  if (!['webp', 'avif'].includes(format)) throw new Error(`Format d'image inconnu : ${format}`);
  return `${consoleSlug}/${releaseId}/${type}-${String(md5).slice(0, 8).toLowerCase()}.${format}`;
}
export const R2_PATH_PREFIX = 'r2/';
