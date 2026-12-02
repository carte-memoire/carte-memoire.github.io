// =====================================================================
// Carte Mémoire · Supprimer du stockage Supabase les images remplacées par celles de
// ScreenScraper (rangées dans Cloudflare R2, scripts/import-screenscraper-images.mjs)
//
// À lancer APRÈS le db push de la migration qui remplace les lignes de la table image.
// Lit la liste écrite par l'import (.r2-import/<console>/anciens-fichiers-supabase.txt),
// revérifie juste avant qu'aucune image de la base ne pointe vers l'un de ces fichiers (si
// la migration n'est pas encore en ligne, rien n'est supprimé), puis les supprime par
// paquets avec la commande officielle : npx supabase storage rm … --remote
//
// Usage (depuis le dossier carte-memoire) :
//   node scripts/delete-replaced-images.mjs .r2-import/ps1/anciens-fichiers-supabase.txt              → bilan seul
//   node scripts/delete-replaced-images.mjs .r2-import/ps1/anciens-fichiers-supabase.txt --confirmer  → supprime
// =====================================================================

import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, publicApi, readEnv } from './lib/redump.mjs';

const confirmed = process.argv.includes('--confirmer');
const listArg = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!listArg) {
  console.log('Usage : node scripts/delete-replaced-images.mjs <liste des fichiers> [--confirmer]');
  process.exit(1);
}
const listFile = isAbsolute(listArg) ? listArg : join(ROOT, listArg);
if (!existsSync(listFile)) {
  console.log(`Liste introuvable : ${listArg}`);
  process.exit(1);
}
const list = [...new Set(readFileSync(listFile, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean))];

// Chemins attendus : des images du seau « covers » (jamais un chemin R2, jamais un dossier)
const unsafe = list.filter((p) => !/^(releases|submissions)\/[\w./-]+\.(webp|jpe?g|png)$/i.test(p) || p.includes('..'));
if (unsafe.length) {
  console.log(`ARRÊT : ${unsafe.length} chemin(s) inattendus dans la liste, rien n'est supprimé :\n  ${unsafe.slice(0, 5).join('\n  ')}`);
  process.exit(1);
}

// Garde-fou : aucun fichier de la liste ne doit être utilisé par une fiche (ni comme image,
// ni comme vignette d'une image encore utilisée)
console.log('Vérification : aucune fiche ne doit utiliser ces fichiers…');
const api = publicApi(readEnv());
const used = new Set();
for (let offset = 0; ; offset += 1000) {
  const page = await api(`image?select=path&order=id&limit=1000&offset=${offset}`);
  for (const i of page) {
    used.add(i.path);
    used.add(`${i.path.replace(/\.[a-z0-9]+$/i, '')}-240.webp`);
  }
  if (page.length < 1000) break;
}
const stillUsed = list.filter((p) => used.has(p));
if (stillUsed.length) {
  console.log(`ARRÊT : ${stillUsed.length} fichier(s) de la liste sont encore utilisés par une fiche, rien n'est supprimé.`);
  console.log('(La migration des images est-elle bien en ligne ? npx supabase db push)');
  console.log(`  ${stillUsed.slice(0, 5).join('\n  ')}`);
  process.exit(1);
}
console.log(`  ${list.length} anciens fichiers (images et vignettes), aucun n'est utilisé.`);

if (!confirmed) {
  console.log(`\nPour les supprimer : node scripts/delete-replaced-images.mjs ${listArg} --confirmer`);
  process.exit(0);
}

const npx = (args) => spawnSync('npx', ['supabase', 'storage', ...args, '--remote', '--experimental'], { cwd: ROOT, shell: true, encoding: 'utf8' });

// Le fichier est-il encore dans le stockage ? (liste du dossier qui le contient)
function stillThere(path) {
  const folder = path.slice(0, path.lastIndexOf('/') + 1);
  const result = npx(['ls', `ss:///covers/${folder}`]);
  return (result.stdout ?? '').includes(`"${path.slice(folder.length)}"`) || new RegExp(`(^|\\s)${path.slice(folder.length).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`, 'm').test(result.stdout ?? '');
}

// Paquets de 150 (au-delà : « Argument list too long ») ; --yes : sans réponse, la commande
// ne supprime rien (sans le dire)
const BATCH = 150;
let done = 0;
for (let i = 0; i < list.length; i += BATCH) {
  const batch = list.slice(i, i + BATCH);
  const result = npx(['rm', ...batch.map((p) => `ss:///covers/${p}`), '--yes']);
  if (result.status !== 0) {
    console.log(`\nÉchec sur le paquet ${i / BATCH + 1} : ${(result.stderr || result.stdout || '').trim().slice(0, 400)}`);
    console.log(`${done} fichiers supprimés jusqu'ici ; les autres sont intacts (et toujours inutilisés). Relancer la même commande.`);
    process.exit(1);
  }
  if (stillThere(batch[0])) {
    console.log(`\nARRÊT : la commande n'a rien supprimé (${batch[0]} est toujours là).`);
    console.log((result.stdout || result.stderr || '').trim().slice(0, 400));
    process.exit(1);
  }
  done += batch.length;
  console.log(`  ${done} / ${list.length}`);
}
console.log('\nTerminé : les anciennes images sont supprimées du stockage Supabase.');
