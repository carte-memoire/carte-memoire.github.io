// Vignettes des jaquettes : 240 px de large au plus (336 de haut), pour les grilles du site
// (accueil, catalogue, Ma collection), où une jaquette s'affiche sur 70 à 120 px. La grande
// image (480 px) reste pour les fiches, le boîtier 3D et la carte de collection.
// Le nom suit la jaquette : « releases/12/front.webp » → « releases/12/front-240.webp »
// (même règle que thumbPath dans web/src/lib/supabase.ts).
import sharp from 'sharp';

export function thumbPath(path) {
  return `${path.replace(/\.[a-z0-9]+$/i, '')}-240.webp`;
}

export async function makeThumb(image) {
  return sharp(image, { failOn: 'error' })
    .resize({ width: 240, height: 336, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 74, effort: 6 })
    .toBuffer();
}
