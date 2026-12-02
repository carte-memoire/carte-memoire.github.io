// =====================================================================
// Carte Mémoire · Vérifier l'accès au seau Cloudflare R2
//
// Envoie une petite image d'essai (fabriquée ici, rien de tiers), la relit
// par l'API puis par l'adresse publique, et la supprime. N'affiche aucune clé.
//
// Usage (depuis le dossier carte-memoire, après avoir rempli .env.r2) :
//   node scripts/r2-verifier.mjs
// =====================================================================

import sharp from 'sharp';
import { createR2, loadR2Config } from './lib/r2.mjs';

const config = loadR2Config();
const r2 = createR2({ config });
const key = `essai/verification-${Date.now()}.webp`;
const host = new URL(config.publicUrl).hostname.replace(/^[^.]+/, '*');
const step = (ok, label) => { console.log(`${ok ? '✔' : '✘'} ${label}`); if (!ok) process.exitCode = 1; return ok; };

const image = await sharp({ create: { width: 120, height: 120, channels: 3, background: '#2a7' } }).webp({ quality: 80 }).toBuffer();

try {
  await r2.put(key, image, { contentType: 'image/webp' });
  step(true, `Envoi de l'image d'essai (${image.length} octets) dans le seau « ${config.bucket} »`);

  const meta = await r2.head(key);
  step(meta?.size === image.length && meta?.contentType === 'image/webp', `Relecture par l'API : ${meta ? `${meta.size} octets, ${meta.contentType}` : 'absente'}`);

  const res = await fetch(r2.publicUrl(key));
  const bytes = res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  step(res.ok && bytes?.equals(image), `Lecture publique (${host}) : ${res.status}${res.ok ? `, ${res.headers.get('content-type')}, cache « ${res.headers.get('cache-control') ?? '—'} »` : ''}`);
} catch (err) {
  step(false, r2.mask(err.message));
} finally {
  try {
    await r2.delete(key);
    step((await r2.head(key)) === null, 'Image d\'essai supprimée');
  } catch (err) {
    step(false, `Suppression : ${r2.mask(err.message)}`);
  }
}
