// =====================================================================
// Carte Mémoire · Vignettes de toutes les jaquettes déjà en ligne
// =====================================================================
// Pour chaque jaquette (recto) du stockage, une vignette de 240 px (lib/thumbs.mjs), écrite
// dans .covers-import/thumbs/ avec le chemin qu'elle aura dans le stockage. Reprend là où il
// s'est arrêté (les vignettes déjà faites sont gardées).
//
// Étapes (depuis le dossier carte-memoire) :
//   1. La liste des jaquettes (lecture seule) :
//        npx supabase db query --remote --read-only -f scripts/sql/front-paths.sql > .covers-import/front-paths.json
//   2. node scripts/make-thumbnails.mjs
//   3. L'envoi, avec un cache navigateur d'un mois (une vignette ne change jamais de contenu) :
//        npx supabase storage cp -r .covers-import/thumbs/releases ss:///covers --remote -j 8 --experimental --cache-control "public, max-age=2592000"
// =====================================================================

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ROOT, USER_AGENT, readEnv } from './lib/redump.mjs';
import { makeThumb, thumbPath } from './lib/thumbs.mjs';

// La liste : le JSON de la requête (front-paths.json), ou une liste déjà extraite (.txt)
function readPaths() {
  const txt = join(ROOT, '.covers-import', 'front-paths.txt');
  const json = join(ROOT, '.covers-import', 'front-paths.json');
  if (existsSync(json)) {
    const t = readFileSync(json, 'utf8');
    const start = t.indexOf('[', t.indexOf('"paths"'));
    let depth = 0;
    let end = start;
    for (; end < t.length; end++) {
      if (t[end] === '[') depth++;
      else if (t[end] === ']' && --depth === 0) break;
    }
    return JSON.parse(t.slice(start, end + 1));
  }
  if (existsSync(txt)) return readFileSync(txt, 'utf8').split('\n').filter(Boolean);
  throw new Error('Liste des jaquettes introuvable : voir l\'étape 1 en tête du script.');
}

const env = readEnv();
const paths = readPaths().filter((p) => /^[\w./-]+$/.test(p));
const outDir = join(ROOT, '.covers-import', 'thumbs');
const failures = [];
let done = 0;
let made = 0;

async function processPath(path) {
  const target = join(outDir, thumbPath(path));
  if (!existsSync(target)) {
    const url = `${env.VITE_SUPABASE_URL}/storage/v1/object/public/covers/${path}`;
    let response;
    for (let attempt = 1; ; attempt++) {
      response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
      if (response.ok || response.status === 404 || attempt === 4) break;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
    if (!response.ok) throw new Error(`${response.status}`);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, await makeThumb(Buffer.from(await response.arrayBuffer())));
    made++;
  }
  if (++done % 500 === 0) console.log(`  ${done} / ${paths.length} (${made} nouvelles)`);
}

console.log(`${paths.length} jaquettes`);
const queue = [...paths];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let p = queue.shift(); p; p = queue.shift()) {
    try {
      await processPath(p);
    } catch (err) {
      failures.push(`${p} : ${err.message}`);
    }
  }
}));
console.log(`\n${done} traitées, ${made} vignettes créées, ${failures.length} échec(s)`);
if (failures.length) {
  writeFileSync(join(ROOT, '.covers-import', 'thumbs-echecs.txt'), failures.join('\n'));
  console.log('Échecs : .covers-import/thumbs-echecs.txt (relancer le script les reprend)');
}
