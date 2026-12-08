// Où est rangée une image du catalogue, d'après son chemin (colonne image.path)
//
// - « releases/12/front.webp », « submissions/… » : stockage Supabase (seau « covers »),
//   les jaquettes d'avant décembre 2026 et les envois des membres ;
// - « r2/ps1/12/front-0fa10a01.webp » : Cloudflare R2, les images importées de
//   ScreenScraper (scripts/import-screenscraper-images.mjs). La clé dans le seau est le
//   chemin sans « r2/ » ; l'adresse publique du seau vient de VITE_IMAGES_URL (elle
//   n'est pas secrète, contrairement aux clés d'envoi, qui ne quittent jamais scripts/).
//
// Le site ne peut que LIRE dans R2 : une image R2 retirée d'une fiche reste dans le seau,
// et le ménage se fait depuis scripts/ (fichiers qu'aucune fiche n'utilise plus).
// Même règle dans web/scripts/prerender.mjs.

export const R2_PREFIX = 'r2/';

// Adresse du seau en production (sous-domaine à nous, servi par Cloudflare)
export const DEFAULT_IMAGES_URL = 'https://images.carte-memoire.app';

export const isR2Path = (path: string) => path.startsWith(R2_PREFIX);

// « releases/12/front.webp » → chaque morceau encodé, les « / » gardés
const encodePath = (path: string) => path.split('/').map(encodeURIComponent).join('/');

// Adresse publique d'une image rangée dans R2 (chemin avec « r2/ »)
export function r2Url(path: string, imagesUrl: string): string {
  return `${imagesUrl.replace(/\/+$/, '')}/${encodePath(path.slice(R2_PREFIX.length))}`;
}

// Les fichiers d'images à retirer du stockage Supabase : celles qui y sont (pas celles
// de R2, que le site ne peut pas effacer), et la vignette de chacune
export function supabaseFiles(paths: readonly string[]): string[] {
  return paths.filter((p) => !isR2Path(p)).flatMap((p) => [p, thumbPath(p)]);
}

// Numéro du disque d'une image « disc » : « r2/ps1/12/disc2-0fa10a01.avif » → 2 (disques 2, 3…
// des jeux sur plusieurs CD, importés de ScreenScraper, 2026-12-08). Sans numéro dans le nom
// (« disc-… », le disque 1, ou une image envoyée par un membre) : 1
export function discNumber(path: string): number {
  const n = Number(path.match(/\/disc(\d+)-[^/]*$/)?.[1]);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

// Les images de disque d'une version, dans l'ordre des disques (à numéro égal : la plus ancienne)
export function discImages<T extends { type: string; path: string; id?: number }>(images: readonly T[]): T[] {
  return images.filter((i) => i.type === 'disc').sort((a, b) => discNumber(a.path) - discNumber(b.path) || (a.id ?? 0) - (b.id ?? 0));
}

// Sa vignette (240 px de large au plus), pour les grilles : « releases/12/front.webp » →
// « releases/12/front-240.webp » (même règle que scripts/lib/thumbs.mjs, qui les fabrique,
// pour Supabase comme pour R2)
export function thumbPath(path: string): string {
  return `${path.replace(/\.[a-z0-9]+$/i, '')}-240.webp`;
}
