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

// Sa vignette (240 px de large au plus), pour les grilles : « releases/12/front.webp » →
// « releases/12/front-240.webp » (même règle que scripts/lib/thumbs.mjs, qui les fabrique,
// pour Supabase comme pour R2)
export function thumbPath(path: string): string {
  return `${path.replace(/\.[a-z0-9]+$/i, '')}-240.webp`;
}
