// =====================================================================
// Carte Mémoire · Images ScreenScraper → Cloudflare R2 (recto, verso, tranche, CD)
//
// Pour CHAQUE version d'une console (PS1 par défaut ; éditions standard, en boîte) :
//   1. retrouve son jeu chez ScreenScraper (jeuInfos), comme l'essai
//      (scripts/screenscraper-essai.mjs) : par code produit, puis par nom de fichier Redump
//      + empreintes. Une seule fiche suffit en général pour toutes les versions d'un jeu ;
//      une version dont la région manque à cette fiche est cherchée à son tour par son code ;
//   2. prend les images de SA région exacte (règles : lib/screenscraper-images.mjs, testées) ;
//   3. les convertit au format du site (recto 480 × 672 WebP q72 + vignette 240 px, tranche WebP,
//      verso et CD 1 000 px AVIF : IMAGE_KINDS) et les envoie dans le seau R2 (clé
//      « ps1/<version>/<type>-<md5>.webp|avif ») ;
//   4. écrit la migration qui remplace les lignes de la table image, et la liste des anciens
//      fichiers du stockage Supabase à supprimer ensuite (scripts/delete-replaced-images.mjs).
//
// Ne prend PAS d'image pour : les rééditions et éditions collector (ScreenScraper n'a que la
// boîte standard), les versions sans région sûre, celles dont le jeu trouvé ne porte aucun de
// nos titres (code produit douteux : liste à relire dans le bilan).
//
// Reprise : l'état est dans .r2-import/<console>/etat.json et toutes les réponses de
// ScreenScraper sont en cache (.screenscraper-cache/) : relancer la même commande le
// lendemain reprend là où le quota du jour a arrêté l'import, sans rien redemander.
// Les originaux téléchargés (PNG de 0,5 à 1,5 Mo) sont effacés du cache une fois convertis
// (--garder-originaux pour les garder) : la console entière en ferait plus de 10 Go.
//
// Usage (depuis le dossier carte-memoire, après avoir rempli .env.screenscraper et .env.r2) :
//   node scripts/import-screenscraper-images.mjs --a-blanc       → compte les requêtes, rien n'est fait
//   node scripts/import-screenscraper-images.mjs --versions 50   → échantillon fixe (planche de relecture)
//   node scripts/import-screenscraper-images.mjs                 → toute la console
//   node scripts/import-screenscraper-images.mjs --migration     → écrit seulement la migration et la
//                                                                   liste des anciens fichiers (sans requête)
//   node scripts/import-screenscraper-images.mjs --disques       → jeux sur plusieurs CD : ajoute les
//                                                                   disques 2, 3… (voir plus bas)
// Options : --console PS1, --graine 2026, --garder-originaux
//
// Images : ScreenScraper (screenscraper.fr), licence CC BY-NC-SA 4.0 (crédit : page Mentions
// légales). Les URL de médias de jeuInfos contiennent les identifiants : le client les efface,
// et on télécharge toujours par client.mediaFromUrl().
// =====================================================================

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import sharp from 'sharp';
import { consoleFromArgs, nextMigrationStamp, redumpDatUrl } from './lib/consoles.mjs';
import { bestMatch, buildIndex, normalize, parseName, publicApi, readEnv } from './lib/redump.mjs';
import { createR2, loadR2Config } from './lib/r2.mjs';
import { CACHE_DIR, QuotaError, ROOT, SYSTEM_ID, ScreenScraperError, createClient, loadCredentials, readGame } from './lib/screenscraper.mjs';
import { IMAGE_KINDS, R2_PATH_PREFIX, namesMatch, pickMedia, r2Key, releaseRegions, romRegions } from './lib/screenscraper-images.mjs';
import { makeThumb, thumbPath } from './lib/thumbs.mjs';

const CONSOLE = consoleFromArgs();
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? fallback : process.argv[i + 1];
};
const DRY = process.argv.includes('--a-blanc');
const MIGRATION_ONLY = process.argv.includes('--migration');
const DISCS = process.argv.includes('--disques');
const KEEP_ORIGINALS = process.argv.includes('--garder-originaux');
const SAMPLE = Number(arg('--versions', 0));
const SEED = Number(arg('--graine', 2026));
const SYSTEM = SYSTEM_ID[CONSOLE.code];
// Consoles à cartouches (fichiers No-Intro) : pas de code produit, la cartouche se retrouve par
// son fichier (titre et région, puis nom et empreintes chez ScreenScraper) ; pas encore d'image
// de cartouche (le site n'affiche que des CD dans le type « disc »)
const CARTRIDGE = CONSOLE.datFolder === 'no-intro';
const KINDS = CARTRIDGE ? IMAGE_KINDS.filter((k) => k.type !== 'disc') : IMAGE_KINDS;
if (!SYSTEM) throw new Error(`Pas d'identifiant ScreenScraper connu pour ${CONSOLE.code}`);

// Images ScreenScraper à ne jamais importer, repérées à la relecture des planches : les
// 8 premiers caractères de leur empreinte md5 (ceux du nom de la clé dans le seau). La
// version garde alors son image actuelle.
const EXCLUDED = {
  '23c41b35': 'Spawn: The Eternal, verso PAL reconstitué par un fan (code-barres « UNOFFICIAL GAME BOX »)',
};
// Image unie (écart-type moyen des couleurs sous ce seuil) : un aplat, pas un scan (le verso
// italien de BallBlazer Champions est un rectangle vert). Une vraie tranche noire est à ~60.
const MIN_STDEV = 6;
async function rejectReason(webp, hash) {
  if (EXCLUDED[hash]) return EXCLUDED[hash];
  const { channels } = await sharp(webp).stats();
  const spread = channels.slice(0, 3).reduce((s, c) => s + c.stdev, 0) / 3;
  return spread < MIN_STDEV ? `image unie (écart-type ${spread.toFixed(1)})` : null;
}

const WORK = join(ROOT, '.r2-import', CONSOLE.slug);
const FILES = join(WORK, 'fichiers'); // images converties, rangées comme dans le seau
const STATE_FILE = join(WORK, 'etat.json');
mkdirSync(FILES, { recursive: true });

const env = readEnv();
const api = publicApi(env);
const supabaseUrl = (path) => `${env.VITE_SUPABASE_URL}/storage/v1/object/public/covers/${path.split('/').map(encodeURIComponent).join('/')}`;
const html = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const codeKey = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
// Titre comparable : sans casse, accents, ponctuation ni article (« Legend of Dragoon, The »)
const titleKey = (s) => normalize(String(s ?? '').replace(/^(the|a|an)\s+/i, '').replace(/,\s*(the|a|an)\b/i, ''));
const lit = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replaceAll("'", "''")}'`);

// ---------------------------------------------------------------------
// État (reprise)
// ---------------------------------------------------------------------
// releases[id] = { ss, how, regions, images: { front: { key, md5, region, width, height, bytes } … } }
//             ou { skipped: 'introuvable' | 'nom' | 'aucune image', … } ;
// converted[« front:md5 »] = clé du fichier converti (une même image ScreenScraper, reprise
// par plusieurs versions ou régions, n'est téléchargée et convertie qu'une fois) ;
// uploaded[clé] = octets envoyés dans R2.
const state = existsSync(STATE_FILE)
  ? JSON.parse(readFileSync(STATE_FILE, 'utf8'))
  : { console: CONSOLE.code, releases: {}, converted: {}, uploaded: {} };
function saveState() {
  if (DRY) return;
  writeFileSync(`${STATE_FILE}.tmp`, JSON.stringify(state));
  renameSync(`${STATE_FILE}.tmp`, STATE_FILE);
}

// ---------------------------------------------------------------------
// 1. Nos versions (API publique, lecture seule)
// ---------------------------------------------------------------------
console.log(`Lecture des versions ${CONSOLE.code} de la base…`);
const [platform] = await api(`platform?select=id&short_name=eq.${CONSOLE.code}`);
const all = [];
for (let offset = 0; ; offset += 1000) {
  const page = await api(`release?select=id,game_id,zone,product_code,edition_type,format,media_count,local_title,release_region(region(code)),image(id,type,path,uploaded_by),game(title)&platform_id=eq.${platform.id}&order=id&limit=1000&offset=${offset}`);
  all.push(...page);
  if (page.length < 1000) break;
}
const byId = new Map(all.map((r) => [r.id, r]));
const releasesOfGame = new Map();
for (const r of all) releasesOfGame.set(r.game_id, [...(releasesOfGame.get(r.game_id) ?? []), r]);

// Versions qui peuvent recevoir des images : édition standard, en boîte, région sûre
const eligible = all.filter((r) => r.edition_type === 'standard' && r.format === 'physical' && releaseRegions(r).length > 0);
console.log(`  ${all.length} versions, dont ${eligible.length} éditions standard en boîte avec une région sûre.`);

// Cartouches : la version → son fichier No-Intro (même rapprochement titre + région que les
// jaquettes libretro, scripts/import-covers.mjs), dont le nom et les empreintes servent à
// retrouver le jeu chez ScreenScraper
const cartOf = new Map();
if (CARTRIDGE) {
  const keysOfGame = new Map();
  for (const r of all) {
    if (!keysOfGame.has(r.game_id)) keysOfGame.set(r.game_id, new Set([normalize(r.game.title)]));
    keysOfGame.get(r.game_id).add(normalize(r.local_title));
  }
  const entries = [];
  for (const block of (await datText()).split(/\ngame \(/).slice(1)) {
    const name = /\n\tname "([^"]+)"/.exec(block)?.[1];
    const rom = /rom \( name "([^"]+)" size (\d+) crc ([0-9A-F]+) md5 ([0-9A-F]+) sha1 ([0-9A-F]+)/i.exec(block);
    const info = name && rom ? parseName(name, { unlicensed: CONSOLE.unlicensed }) : null;
    if (info) entries.push({ ...info, name, rom: rom[1], size: Number(rom[2]), crc: rom[3], md5: rom[4], sha1: rom[5] });
  }
  const index = buildIndex(entries);
  for (const r of all) {
    const match = r.zone && bestMatch(r, keysOfGame, index);
    if (match) cartOf.set(r.id, match.entry);
  }
  console.log(`  Cartouches No-Intro : ${cartOf.size} versions reliées à leur fichier (sur ${all.length}).`);
}
// La version a-t-elle de quoi être cherchée directement (code produit, ou fichier de cartouche) ?
const hasKey = (r) => (CARTRIDGE ? cartOf.has(r.id) : Boolean(r.product_code));

// Échantillon fixe (--versions N) : un peu de chaque région, dont des versions nationales
function sample(list, n) {
  let a = SEED >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const shares = { eu: 0.24, us: 0.2, jp: 0.24, fr: 0.1, de: 0.08, it: 0.06, sp: 0.04 };
  const quota = Object.fromEntries(Object.entries(shares).map(([k, v]) => [k, Math.max(2, Math.round(n * v))]));
  quota.autre = Math.max(0, n - Object.values(quota).reduce((s, v) => s + v, 0));
  const out = [];
  const seenGames = new Set();
  for (const r of list.filter(hasKey).map((x) => ({ x, k: rand() })).sort((p, q) => p.k - q.k).map((p) => p.x)) {
    const g = quota[releaseRegions(r)[0]] !== undefined ? releaseRegions(r)[0] : 'autre';
    if (!quota[g] || seenGames.has(r.game_id)) continue;
    quota[g]--;
    seenGames.add(r.game_id);
    out.push(r);
    if (out.length >= n) break;
  }
  return out;
}
const targets = SAMPLE ? sample(eligible, SAMPLE) : eligible;
if (SAMPLE) console.log(`  Échantillon : ${targets.length} versions (graine ${SEED}).`);

// ---------------------------------------------------------------------
// 2. Migration et liste des anciens fichiers (d'après l'état, sans requête)
// ---------------------------------------------------------------------
function writeMigration() {
  const rows = [];
  for (const [id, entry] of Object.entries(state.releases)) {
    const r = byId.get(Number(id));
    if (!r || !entry.images) continue;
    for (const [type, img] of Object.entries(entry.images)) {
      if (!state.uploaded[img.key]) continue; // pas encore dans le seau
      rows.push({ r, type, path: `${R2_PATH_PREFIX}${img.key}` });
    }
    // Disques 2, 3… d'un jeu sur plusieurs CD (--disques) : des lignes « disc » de plus
    for (const img of Object.values(entry.discs ?? {})) {
      if (state.uploaded[img.key]) rows.push({ r, type: 'disc', path: `${R2_PATH_PREFIX}${img.key}` });
    }
  }
  rows.sort((a, b) => a.r.id - b.r.id || a.type.localeCompare(b.type));
  if (rows.length === 0) {
    console.log('Aucune image envoyée : pas de migration.');
    return;
  }
  // Anciens fichiers du stockage Supabase : les images remplacées (même version, même type)
  // et leurs vignettes. Ceux envoyés par des membres sont gardés dans le stockage (leurs
  // photos ne disparaissent pas pour de bon) ; la fiche, elle, prend l'image ScreenScraper.
  const replaced = new Set(rows.map((x) => `${x.r.id}:${x.type}`));
  const oldFiles = [];
  const keptMemberFiles = [];
  for (const r of new Set(rows.map((x) => x.r))) {
    for (const img of r.image) {
      if (!replaced.has(`${r.id}:${img.type}`) || img.path.startsWith(R2_PATH_PREFIX)) continue;
      if (img.uploaded_by) keptMemberFiles.push(img.path);
      else oldFiles.push(img.path, ...(img.type === 'front' ? [thumbPath(img.path)] : [])); // vignettes : rectos seulement
    }
  }
  const releasesCount = new Set(rows.map((x) => x.r.id)).size;
  const byType = Object.fromEntries(IMAGE_KINDS.map((k) => [k.type, rows.filter((x) => x.type === k.type).length]));
  const stamp = nextMigrationStamp(ROOT);
  const name = `${stamp}_screenscraper_images_${CONSOLE.slug}.sql`;
  const listFile = join(WORK, 'anciens-fichiers-supabase.txt');
  const today = new Date().toISOString().slice(0, 10);
  const sql = `-- =====================================================================
-- Carte Mémoire · Images ${CONSOLE.code} de ScreenScraper, rangées dans Cloudflare R2 (${today})
--
-- Fichier GÉNÉRÉ par scripts/import-screenscraper-images.mjs.
-- ${rows.length} images pour ${releasesCount} versions : recto ${byType.front}, verso ${byType.back}, tranche ${byType.spine}, CD ${byType.disc}.
-- Chacune vient de la région exacte de sa version (une version française ne reçoit que les
-- images « fr » de ScreenScraper, la version européenne de base les images « eu »…).
-- Pour chaque version et chaque type d'image importé, l'image actuelle (libretro-thumbnails
-- ou envoi d'un membre, décision du 2026-12-02) est remplacée ; les autres restent.
-- Chemins « r2/… » : servis par le seau R2 (web/src/lib/imagePaths.ts, VITE_IMAGES_URL).
--
-- Garde-fou : une ligne n'est appliquée que si la version existe encore, sur la même console,
-- avec la même zone et le même code produit (numéros de la base en ligne au moment de
-- l'import). Sur une autre base (tests), rien ou presque n'est fait.
--
-- Après db push : supprimer les anciens fichiers du stockage Supabase (${oldFiles.length} fichiers,
-- vignettes comprises ; la commande revérifie qu'aucune fiche ne les utilise plus) :
--   node scripts/delete-replaced-images.mjs .r2-import/${CONSOLE.slug}/anciens-fichiers-supabase.txt --confirmer
--
-- Images : ScreenScraper (https://www.screenscraper.fr/), licence CC BY-NC-SA 4.0.
-- =====================================================================

create temporary table ss_image (
  release_id   bigint not null,
  zone         text,
  product_code text,
  type         public.image_type not null,
  path         text not null
);

insert into ss_image (release_id, zone, product_code, type, path) values
${rows.map((x) => `  (${x.r.id}, ${lit(x.r.zone)}, ${lit(x.r.product_code)}, '${x.type}', ${lit(x.path)})`).join(',\n')};

-- La version a-t-elle changé depuis l'import ?
delete from ss_image s
where not exists (
  select 1 from public.release r join public.platform p on p.id = r.platform_id
  where r.id = s.release_id and p.short_name = ${lit(CONSOLE.code)}
    and r.zone::text is not distinct from s.zone and r.product_code is not distinct from s.product_code
);

-- Remplacement : l'ancienne image de ce type part, la nouvelle arrive (un jeu sur plusieurs CD
-- garde toutes ses nouvelles images de disque)
delete from public.image i
using ss_image s
where i.release_id = s.release_id and i.type = s.type
  and not exists (select 1 from ss_image n where n.release_id = i.release_id and n.path = i.path);

insert into public.image (release_id, type, path)
select release_id, type, path from ss_image
on conflict (path) do nothing;

drop table ss_image;
`;
  writeFileSync(join(ROOT, 'supabase', 'migrations', name), sql);
  writeFileSync(listFile, `${oldFiles.join('\n')}\n`);
  console.log(`\nMigration : supabase/migrations/${name} (${rows.length} images, ${releasesCount} versions)`);
  console.log(`Anciens fichiers à supprimer après db push : ${relative(ROOT, listFile)} (${oldFiles.length}) ; envois des membres gardés dans le stockage : ${keptMemberFiles.length}`);
}

// Migration des disques suivants seuls (--disques) : elle ne fait qu'AJOUTER des lignes « disc »,
// le disque 1 et les autres images restent
function writeDiscsMigration() {
  const rows = [];
  for (const [id, entry] of Object.entries(state.releases)) {
    const r = byId.get(Number(id));
    if (!r) continue;
    for (const [n, img] of Object.entries(entry.discs ?? {})) {
      if (state.uploaded[img.key]) rows.push({ r, n: Number(n), path: `${R2_PATH_PREFIX}${img.key}` });
    }
  }
  rows.sort((a, b) => a.r.id - b.r.id || a.n - b.n);
  if (rows.length === 0) {
    console.log('Aucun disque suivant envoyé : pas de migration.');
    return;
  }
  const releasesCount = new Set(rows.map((x) => x.r.id)).size;
  const byDisc = Object.entries(Object.groupBy(rows, (x) => x.n)).map(([n, list]) => `disque ${n} : ${list.length}`).join(', ');
  const name = `${nextMigrationStamp(ROOT)}_screenscraper_disques_${CONSOLE.slug}.sql`;
  const today = new Date().toISOString().slice(0, 10);
  const sql = `-- =====================================================================
-- Carte Mémoire · Jeux ${CONSOLE.code} sur plusieurs CD : les disques 2, 3… de ScreenScraper (${today})
--
-- Fichier GÉNÉRÉ par scripts/import-screenscraper-images.mjs --disques.
-- ${rows.length} images pour ${releasesCount} versions (${byDisc}).
-- L'import d'images n'avait pris que le disque 1. Ici, seulement les versions de 2 disques ou
-- plus qui ont déjà leur disque 1, et seulement les disques de la MÊME région que lui, jusqu'au
-- nombre de disques de la version. Le numéro du disque est dans le chemin (« disc2-… ») :
-- le site le lit là (web/src/lib/imagePaths.ts). Rien n'est retiré.
--
-- Garde-fou : une ligne n'est appliquée que si la version existe encore, sur la même console,
-- avec la même zone, le même code produit et au moins ce nombre de disques.
--
-- Images : ScreenScraper (https://www.screenscraper.fr/), licence CC BY-NC-SA 4.0.
-- =====================================================================

create temporary table ss_disc (
  release_id   bigint not null,
  zone         text,
  product_code text,
  disc         smallint not null,
  path         text not null
);

insert into ss_disc (release_id, zone, product_code, disc, path) values
${rows.map((x) => `  (${x.r.id}, ${lit(x.r.zone)}, ${lit(x.r.product_code)}, ${x.n}, ${lit(x.path)})`).join(',\n')};

-- La version a-t-elle changé depuis l'import ?
delete from ss_disc s
where not exists (
  select 1 from public.release r join public.platform p on p.id = r.platform_id
  where r.id = s.release_id and p.short_name = ${lit(CONSOLE.code)}
    and r.zone::text is not distinct from s.zone and r.product_code is not distinct from s.product_code
    and coalesce(r.media_count, 1) >= s.disc
);

insert into public.image (release_id, type, path)
select release_id, 'disc', path from ss_disc
on conflict (path) do nothing;

drop table ss_disc;
`;
  writeFileSync(join(ROOT, 'supabase', 'migrations', name), sql);
  console.log(`\nMigration : supabase/migrations/${name} (${rows.length} images, ${releasesCount} versions)`);
}

if (MIGRATION_ONLY) {
  writeMigration();
  process.exit(0);
}

// ---------------------------------------------------------------------
// 3. Le .dat Redump : code produit → fichier de la piste 1 (nom, taille, empreintes)
// ---------------------------------------------------------------------
async function datText() {
  const local = CONSOLE.code === 'PS1' ? join(ROOT, '.redump-import', 'redump.dat') : null;
  const cached = join(CACHE_DIR, 'redump', `${CONSOLE.code}.dat`);
  let text;
  if (local && existsSync(local)) text = readFileSync(local, 'utf8');
  else if (existsSync(cached)) text = readFileSync(cached, 'utf8');
  else {
    const res = await fetch(redumpDatUrl(CONSOLE));
    if (!res.ok) throw new Error(`.dat Redump : ${res.status}`);
    text = await res.text();
    mkdirSync(dirname(cached), { recursive: true });
    writeFileSync(cached, text);
  }
  return text;
}
async function loadRedump() {
  const text = await datText();
  const bySerial = new Map();
  for (const block of text.split(/\ngame \(/).slice(1)) {
    const serials = /^\s*serial "([^"]+)"/m.exec(block)?.[1];
    const rom = /rom \( name "([^"]+)" size (\d+) crc ([0-9A-F]+) md5 ([0-9A-F]+) sha1 ([0-9A-F]+)/i.exec(block);
    if (!serials || !rom) continue;
    for (const serial of serials.split(/[,\s]+/).filter(Boolean)) {
      const key = codeKey(serial);
      if (!bySerial.has(key)) bySerial.set(key, { rom: rom[1], size: Number(rom[2]), crc: rom[3], md5: rom[4], sha1: rom[5] });
    }
  }
  return bySerial;
}
const redump = CARTRIDGE ? new Map() : await loadRedump();

// ---------------------------------------------------------------------
// 4. ScreenScraper et R2
// ---------------------------------------------------------------------
const client = createClient({ credentials: DRY ? null : loadCredentials(), dryRun: DRY });
const r2 = DRY ? null : createR2({ config: loadR2Config() });
const q0 = await client.start();
if (q0) console.log(`Quotas ScreenScraper : ${q0.today}/${q0.perDay} requêtes aujourd'hui, non trouvés ${q0.koToday}/${q0.koPerDay}.`);

// Un jeu ScreenScraper par code produit (cascade de l'essai) : { jeu, how } | null | undefined (à blanc)
const lookups = new Map();
async function lookup(release) {
  const cart = CARTRIDGE ? cartOf.get(release.id) : null;
  const code = CARTRIDGE ? cart?.rom : release.product_code;
  if (!code) return null;
  if (lookups.has(codeKey(code))) return lookups.get(codeKey(code));
  const tries = CARTRIDGE
    ? [['fichier No-Intro + empreintes', { systemeid: SYSTEM, romtype: 'rom', romnom: cart.rom, romtaille: cart.size, crc: cart.crc, md5: cart.md5, sha1: cart.sha1 }]]
    : [['code produit', { systemeid: SYSTEM, romtype: 'iso', serialnum: code }]];
  const disc = CARTRIDGE ? null : redump.get(codeKey(code));
  if (disc) tries.push(['nom Redump + empreintes', { systemeid: SYSTEM, romtype: 'iso', romnom: disc.rom, romtaille: disc.size, crc: disc.crc, md5: disc.md5, sha1: disc.sha1, serialnum: code }]);
  let result = null;
  for (const [how, params] of tries) {
    let jeu;
    try {
      jeu = await client.gameInfos(params);
    } catch (err) {
      if (err instanceof ScreenScraperError && err.status === 400) continue;
      throw err;
    }
    if (jeu === undefined) { result = undefined; break; }
    if (jeu) {
      result = { how, game: readGame(jeu), roms: (Array.isArray(jeu.roms) ? jeu.roms : []).map((r) => r.romfilename).filter(Boolean) };
      break;
    }
  }
  lookups.set(codeKey(code), result);
  return result;
}

// Conversion au format du site
// Tranche couchée (le grand côté du dessus d'une boîte en paysage : Nintendo 64 européenne ou
// américaine) : redressée d'un quart de tour vers la gauche, comme elle se tient sur l'étagère
// (le bout droit, le logo de la console, en haut ; le titre se lit de bas en haut)
async function convert(file, kind) {
  const { width, height } = await sharp(file).metadata();
  const lying = kind.type === 'spine' && width > height;
  const resized = sharp(file, { failOn: 'error' })
    .rotate(lying ? -90 : 0)
    .resize({ width: kind.width, height: kind.height, fit: 'inside', withoutEnlargement: true });
  const encoded = kind.format === 'avif' ? resized.avif({ quality: kind.quality, effort: 4 }) : resized.webp({ quality: kind.quality, effort: 6 });
  const { data, info } = await encoded.toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// Envois vers R2 : quatre à la fois, pendant que les téléchargements continuent (un seul à la fois)
const pending = new Set();
let uploadError = null;
async function upload(key, data) {
  if (state.uploaded[key]) return;
  await r2.put(key, data, { contentType: key.endsWith('.avif') ? 'image/avif' : 'image/webp' });
  state.uploaded[key] = data.length;
}
async function enqueue(task) {
  while (pending.size >= 4) await Promise.race(pending);
  if (uploadError) throw uploadError;
  const p = task().catch((err) => { uploadError ??= err; }).finally(() => pending.delete(p));
  pending.add(p);
}

// Une image d'une version : téléchargée (ou reprise d'une autre version), convertie, envoyée
const stats = { images: 0, reused: 0, dryImages: 0 };
async function processImage(release, kind, m) {
  const md5 = String(m.md5 ?? '').toLowerCase() || null;
  const convKey = md5 ? `${kind.type}:${md5}` : null;
  let key;
  let meta;
  if (DRY) {
    // À blanc : seulement compter (le client compte la requête si l'image n'est pas en cache)
    if (!(convKey && state.converted[convKey]) && (await client.mediaFromUrl(m.url)) === undefined) stats.dryImages++;
    return null;
  }
  if (md5 && EXCLUDED[md5.slice(0, 8)]) return { rejected: EXCLUDED[md5.slice(0, 8)] };
  if (convKey && state.converted[convKey] && existsSync(join(FILES, state.converted[convKey].key))) {
    // Même image déjà convertie pour une autre version : copie sous la clé de cette version
    meta = state.converted[convKey];
    if (meta.rejected) return { rejected: meta.rejected };
    key = r2Key(CONSOLE.slug, release.id, kind.type, md5, kind.format);
    stats.reused++;
  } else {
    const file = await client.mediaFromUrl(m.url);
    if (file === undefined) { stats.dryImages++; return null; }
    if (file === null) return null; // NOMEDIA
    let source = file.path;
    if (!existsSync(source)) {
      // Original effacé après une conversion dont l'état a été perdu : on le redemande
      rmSync(join(dirname(source), `${file.file.replace(/\.[a-z0-9]+$/i, '')}.json`), { force: true });
      const again = await client.mediaFromUrl(m.url);
      if (!again) return null;
      source = again.path;
    }
    const bytes = readFileSync(source);
    const realMd5 = createHash('md5').update(bytes).digest('hex');
    key = r2Key(CONSOLE.slug, release.id, kind.type, md5 ?? realMd5, kind.format);
    const out = await convert(bytes, kind);
    const rejected = await rejectReason(out.data, (md5 ?? realMd5).slice(0, 8));
    if (rejected) {
      if (convKey) state.converted[convKey] = { rejected };
      if (!KEEP_ORIGINALS) rmSync(source, { force: true });
      return { rejected };
    }
    mkdirSync(dirname(join(FILES, key)), { recursive: true });
    writeFileSync(join(FILES, key), out.data);
    if (kind.thumb) writeFileSync(join(FILES, thumbPath(key)), await makeThumb(out.data));
    meta = { key, width: out.width, height: out.height, bytes: out.data.length, sourceBytes: bytes.length };
    if (convKey) state.converted[convKey] = meta;
    if (!KEEP_ORIGINALS) rmSync(source, { force: true });
    stats.images++;
  }
  // Fichier de cette version (copie locale si l'image vient d'une autre version)
  if (key !== meta.key) {
    mkdirSync(dirname(join(FILES, key)), { recursive: true });
    writeFileSync(join(FILES, key), readFileSync(join(FILES, meta.key)));
    if (kind.thumb) writeFileSync(join(FILES, thumbPath(key)), readFileSync(join(FILES, thumbPath(meta.key))));
  }
  const files = [key, ...(kind.thumb ? [thumbPath(key)] : [])];
  await enqueue(async () => { for (const k of files) await upload(k, readFileSync(join(FILES, k))); });
  return { key, md5: md5 ?? null, region: m.region, width: meta.width, height: meta.height, bytes: meta.bytes, checked: true };
}

// Contrôle des images importées avant l'ajout d'une exclusion ou du seuil d'image unie :
// rejetées, elles sortent de l'état (pas de migration pour elles) et du seau
if (!DRY) {
  let removed = 0;
  for (const entry of Object.values(state.releases)) {
    for (const [type, img] of Object.entries(entry.images ?? {})) {
      if (img.checked && !EXCLUDED[img.key.match(/-([0-9a-f]{8})\.(?:webp|avif)$/)?.[1]]) continue;
      const file = join(FILES, img.key);
      const reason = EXCLUDED[img.key.match(/-([0-9a-f]{8})\.(?:webp|avif)$/)?.[1]] ?? (existsSync(file) ? await rejectReason(readFileSync(file), '') : null);
      img.checked = true;
      if (!reason) continue;
      delete entry.images[type];
      (entry.rejected ??= []).push({ type, reason });
      for (const k of [img.key, ...(type === 'front' ? [thumbPath(img.key)] : [])]) {
        await r2.delete(k);
        delete state.uploaded[k];
      }
      removed++;
    }
    if (entry.images && Object.keys(entry.images).length === 0) { delete entry.images; entry.skipped = 'aucune image'; }
  }
  if (removed) console.log(`Contrôle : ${removed} image(s) déjà importée(s) rejetée(s) (exclusion ou image unie), retirées du seau.`);
  saveState();
}

// Changement de format (2026-12-03 : versos et CD passés du WebP q80 à l'AVIF q45) : les images
// déjà importées sont réencodées depuis leur fichier local, envoyées sous leur nouvelle clé, et
// l'ancienne sort du seau. Seulement AVANT la mise en ligne de la migration : après, l'ancienne
// clé serait encore lue par le site (et gardée un an dans le cache des visiteurs).
if (!DRY) {
  const KIND = Object.fromEntries(IMAGE_KINDS.map((k) => [k.type, k]));
  const stale = [];
  for (const entry of Object.values(state.releases)) {
    for (const [type, img] of Object.entries(entry.images ?? {})) {
      if (KIND[type] && !img.key.endsWith(`.${KIND[type].format}`)) stale.push([type, img]);
    }
  }
  if (stale.length) {
    console.log(`Format : ${stale.length} image(s) à réencoder (${[...new Set(stale.map(([t]) => KIND[t].label))].join(', ')})…`);
    const convertedByKey = new Map(Object.entries(state.converted ?? {}).filter(([, v]) => v?.key).map(([ck, v]) => [v.key, ck]));
    let before = 0;
    let after = 0;
    let done = 0;
    for (const [type, img] of stale) {
      const oldKey = img.key;
      const file = join(FILES, oldKey);
      if (!existsSync(file)) throw new Error(`Fichier local absent, impossible de le réencoder : ${oldKey}`);
      const key = oldKey.replace(/\.[a-z0-9]+$/, `.${KIND[type].format}`);
      const source = readFileSync(file);
      const out = await convert(source, KIND[type]);
      writeFileSync(join(FILES, key), out.data);
      before += source.length;
      after += out.data.length;
      await enqueue(async () => {
        await upload(key, out.data);
        Object.assign(img, { key, width: out.width, height: out.height, bytes: out.data.length });
        const ck = convertedByKey.get(oldKey);
        if (ck) state.converted[ck] = { ...state.converted[ck], key, width: out.width, height: out.height, bytes: out.data.length };
        await r2.delete(oldKey);
        delete state.uploaded[oldKey];
        rmSync(file, { force: true });
      });
      if (++done % 500 === 0) {
        await Promise.allSettled(pending);
        saveState();
        console.log(`  ${done} / ${stale.length} réencodées — ${Math.round(before / 1048576)} → ${Math.round(after / 1048576)} Mo`);
      }
    }
    await Promise.allSettled(pending);
    saveState();
    if (uploadError) throw new Error(`Envoi R2 impossible : ${r2.mask(uploadError.message)}`);
    console.log(`Format : ${stale.length} image(s) réencodée(s), ${Math.round(before / 1048576)} → ${Math.round(after / 1048576)} Mo.`);
  }
}

// Rattrapage : fichiers convertis lors d'un passage précédent dont l'envoi n'a pas abouti
if (!DRY) {
  const missing = [];
  for (const entry of Object.values(state.releases)) {
    for (const [type, img] of Object.entries(entry.images ?? {})) {
      for (const k of [img.key, ...(type === 'front' ? [thumbPath(img.key)] : [])]) {
        if (!state.uploaded[k] && existsSync(join(FILES, k))) missing.push(k);
      }
    }
    for (const img of Object.values(entry.discs ?? {})) {
      if (!state.uploaded[img.key] && existsSync(join(FILES, img.key))) missing.push(img.key);
    }
  }
  if (missing.length) {
    console.log(`Rattrapage : ${missing.length} fichiers convertis à envoyer dans R2…`);
    for (const k of missing) await enqueue(() => upload(k, readFileSync(join(FILES, k))));
    await Promise.allSettled(pending);
    saveState();
    if (uploadError) throw new Error(`Envoi R2 impossible : ${r2.mask(uploadError.message)}`);
  }
}

// Jeux sur plusieurs CD (--disques, 2026-12-08) : l'import n'avait pris que le disque 1. Pour
// chaque version de 2 disques ou plus qui a son disque 1, les disques 2, 3… de la MÊME région que
// lui (jamais une autre), jusqu'au nombre de disques de la version (media_count). Clé R2
// « disc2-<md5> », « disc3-… » : le site lit le numéro du disque dans le chemin.
if (DISCS) {
  const kind = IMAGE_KINDS.find((k) => k.type === 'disc');
  const multi = targets.filter((r) => (r.media_count ?? 1) >= 2 && state.releases[r.id]?.images?.disc && !state.releases[r.id].discsChecked);
  console.log(`Disques suivants : ${multi.length} versions de 2 disques ou plus, avec leur disque 1, à compléter.`);
  const mediasOf = new Map(); // fiche ScreenScraper → ses médias
  let added = 0;
  let checked = 0;
  let stop = null;
  try {
    for (const release of multi) {
      const entry = state.releases[release.id];
      if (!mediasOf.has(entry.ss)) {
        const jeu = await client.gameInfos({ systemeid: SYSTEM, gameid: entry.ss });
        if (jeu === undefined) continue; // à blanc, pas en cache
        mediasOf.set(entry.ss, jeu ? readGame(jeu).medias : []);
      }
      const region = entry.images.disc.region;
      const byNumber = new Map();
      for (const m of mediasOf.get(entry.ss)) {
        if (m.type !== kind.media || m.region !== region || !m.url) continue;
        const n = Number(m.support ?? '');
        if (Number.isInteger(n) && n >= 2 && n <= release.media_count && !byNumber.has(n)) byNumber.set(n, m);
      }
      for (const [n, m] of [...byNumber].sort((a, b) => a[0] - b[0])) {
        const img = await processImage(release, { ...kind, type: `disc${n}` }, m);
        if (img?.rejected) (entry.rejected ??= []).push({ type: `disc${n}`, reason: img.rejected });
        else if (img) {
          (entry.discs ??= {})[n] = img;
          added++;
        }
      }
      if (DRY) continue;
      entry.discsChecked = true;
      if (++checked % 25 === 0) {
        await Promise.allSettled(pending);
        saveState();
        const q = client.quotas;
        console.log(`  ${checked} / ${multi.length} versions, ${added} disques${q ? ` — quota ${q.today}/${q.perDay}` : ''}`);
      }
    }
  } catch (err) {
    if (!(err instanceof ScreenScraperError)) {
      await Promise.allSettled(pending);
      saveState();
      throw err;
    }
    stop = err.message;
    console.log(`\nARRÊT : ${err.message} (relancer la même commande reprend)`);
  }
  await Promise.allSettled(pending);
  saveState();
  if (uploadError) {
    console.log(`\nENVOI R2 INTERROMPU : ${r2.mask(uploadError.message)} (relancer : rien n'est perdu)`);
    process.exit(1);
  }
  if (DRY) {
    console.log(`À blanc : ${client.stats().dry} requêtes à faire.`);
    process.exit(0);
  }
  console.log(`Disques suivants : ${added} image(s) ajoutée(s), ${checked} version(s) vérifiée(s).`);
  if (!stop) writeDiscsMigration();
  process.exit(0);
}

// Les versions à traiter, jeu par jeu
const todo = targets.filter((r) => !state.releases[r.id]);
const games = [...new Set(todo.map((r) => r.game_id))];
console.log(`${todo.length} versions à traiter (${targets.length - todo.length} déjà faites), ${games.length} jeux.`);
let stopReason = null;
let lastSave = Date.now();
let done = 0;
const dryGames = { unknown: 0, versions: 0 };

try {
  for (const gameId of games) {
    const mine = todo.filter((r) => r.game_id === gameId);
    const siblings = releasesOfGame.get(gameId);
    const titles = [...new Set([siblings[0].game.title, ...siblings.map((r) => r.local_title)].filter(Boolean))];
    // Fiche du jeu : par le code d'une de ses versions (standard d'abord, Europe et Amérique en tête)
    const order = [...siblings].filter(hasKey).sort((a, b) =>
      (b.edition_type === 'standard') - (a.edition_type === 'standard')
      || ['eu', 'us', 'jp'].indexOf(releaseRegions(a)[0] ?? '') - ['eu', 'us', 'jp'].indexOf(releaseRegions(b)[0] ?? ''));
    // Les versions de l'échantillon (ou à traiter) d'abord, pour ne pas payer une fiche inutile
    order.sort((a, b) => mine.includes(b) - mine.includes(a));
    let found = null;
    let misses = 0;
    for (const r of order) {
      const res = await lookup(r);
      if (res === undefined) { found = undefined; break; }
      if (res) { found = res; break; }
      if (++misses >= 3) break; // trois codes inconnus : on n'insiste pas (quota des « non trouvés »)
    }
    // En dernier recours (jeu sans code produit, ou codes inconnus) : recherche par nom, seulement
    // si UN seul jeu ScreenScraper porte exactement l'un de nos titres
    // ScreenScraper refuse une recherche trop courte (« informations obligatoires manquantes »,
    // ex. le jeu « X2 ») : pas de recherche sous 3 caractères, et ce refus compte comme sans résultat
    const query = siblings[0].game.title.trim();
    if (found === null && titles.length && query.length >= 3) {
      let list;
      try {
        list = await client.searchGames(query, SYSTEM);
      } catch (error) {
        if (!/informations obligatoires manquantes/i.test(String(error?.message ?? error))) throw error;
        list = [];
      }
      if (list === undefined) found = undefined;
      else {
        const exact = new Map();
        for (const jeu of list.filter((j) => j?.id)) {
          const g = readGame(jeu);
          if (Object.values(g.names).some((n) => titles.some((t) => titleKey(t) === titleKey(n)))) {
            exact.set(g.id, { how: 'recherche par nom', game: g, roms: (Array.isArray(jeu.roms) ? jeu.roms : []).map((r) => r.romfilename).filter(Boolean) });
          }
        }
        if (exact.size === 1) found = [...exact.values()][0];
      }
    }
    if (found === undefined) { dryGames.unknown++; dryGames.versions += mine.length; continue; }

    for (const release of mine) {
      const regions = releaseRegions(release);
      const hasRegion = (f) => f && KINDS.some((k) => pickMedia(f.game.medias, k.media, regions));
      let source = found;
      // La région manque à la fiche du jeu, et aucun disque de cette région n'y est rangé :
      // la version a peut-être sa propre fiche chez ScreenScraper
      if (!hasRegion(source) && hasKey(release) && !(source && regions.some((x) => romRegions(source.roms).has(x)))) {
        const own = await lookup(release);
        if (own === undefined) { dryGames.versions++; continue; }
        if (hasRegion(own)) source = own;
      }
      const entry = { ss: source?.game.id ?? null, how: source?.how ?? null, regions };
      if (!source) entry.skipped = 'introuvable';
      else if (!namesMatch([...Object.values(source.game.names), ...source.roms], [...titles, release.local_title])) {
        entry.skipped = 'nom';
        entry.ssNames = [...new Set(Object.values(source.game.names))].slice(0, 4);
      } else if (!hasRegion(source)) entry.skipped = 'aucune image';
      else {
        entry.images = {};
        for (const kind of KINDS) {
          const m = pickMedia(source.game.medias, kind.media, regions);
          if (!m) continue;
          const img = await processImage(release, kind, m);
          if (img?.rejected) (entry.rejected ??= []).push({ type: kind.type, reason: img.rejected });
          else if (img) entry.images[kind.type] = img;
        }
        if (DRY) continue;
        if (Object.keys(entry.images).length === 0) { delete entry.images; entry.skipped = 'aucune image'; }
      }
      if (DRY) continue;
      state.releases[release.id] = entry;
      done++;
      if (Date.now() - lastSave > 30_000) {
        await Promise.all(pending);
        saveState();
        lastSave = Date.now();
        const q = client.quotas;
        console.log(`  ${done} / ${todo.length} versions${q ? ` — quota ${q.today}/${q.perDay}, non trouvés ${q.koToday}/${q.koPerDay}` : ''}`);
      }
    }
  }
} catch (err) {
  if (!(err instanceof ScreenScraperError)) {
    await Promise.allSettled(pending);
    saveState();
    throw err;
  }
  stopReason = err.message;
  console.log(`\n${err instanceof QuotaError ? 'ARRÊT NET' : 'ARRÊT'} : ${err.message}`);
}
await Promise.allSettled(pending);
saveState();
if (uploadError) {
  console.log(`\nENVOI R2 INTERROMPU : ${r2.mask(uploadError.message)} (relancer : rien n'est perdu)`);
  process.exitCode = 1;
}

// ---------------------------------------------------------------------
// 5. Bilan, planche, migration
// ---------------------------------------------------------------------
const s = client.stats();
if (DRY) {
  console.log(`\nÀ blanc : ${s.dry} requêtes à faire (fiches et images des jeux déjà connus), ${s.cache} déjà en cache.`);
  console.log(`  Jeux sans fiche en cache : ${dryGames.unknown} (${dryGames.versions} versions) → compter ≈ 1,2 requête par jeu + ≈ 3,5 images par version.`);
  const estimate = s.dry + Math.round(dryGames.unknown * 1.2 + dryGames.versions * 3.5);
  console.log(`  Estimation : ≈ ${estimate} requêtes, soit ${Math.ceil(estimate / 19_900)} jour(s) de quota.`);
  process.exit(0);
}

const inTargets = targets.map((r) => [r, state.releases[r.id]]).filter(([, e]) => e);
const count = (pred) => inTargets.filter(([, e]) => pred(e)).length;
const withImages = inTargets.filter(([, e]) => e.images);
const typeCount = Object.fromEntries(IMAGE_KINDS.map((k) => [k.type, withImages.filter(([, e]) => e.images[k.type]).length]));
const totalBytes = Object.values(state.uploaded).reduce((a, b) => a + b, 0);
const summary = [
  `Versions traitées : ${inTargets.length} / ${targets.length}`,
  `  avec des images ScreenScraper : ${withImages.length} (recto ${typeCount.front}, verso ${typeCount.back}, tranche ${typeCount.spine}, CD ${typeCount.disc})`,
  `  jeu introuvable : ${count((e) => e.skipped === 'introuvable')} · nom différent (à relire) : ${count((e) => e.skipped === 'nom')} · aucune image de sa région : ${count((e) => e.skipped === 'aucune image')}`,
  `Images rejetées (liste d'exclusion, image unie) : ${inTargets.reduce((n, [, e]) => n + (e.rejected?.length ?? 0), 0)}`,
  `Requêtes cette fois : ${s.network} (${Object.entries(s.byEndpoint).map(([e, n]) => `${e} ${n}`).join(', ') || '—'}), en cache : ${s.cache}, non trouvés : ${s.notFound}`,
  `Images converties cette fois : ${stats.images}, reprises d'une autre version : ${stats.reused}`,
  `Dans le seau R2 : ${Object.keys(state.uploaded).length} fichiers, ${Math.round(totalBytes / 1048576)} Mo`,
];
console.log(`\n${summary.join('\n')}`);

// Planche de relecture : images actuelles et images ScreenScraper, côte à côte
const LABEL = Object.fromEntries(IMAGE_KINDS.map((k) => [k.type, k.label]));
const rowsHtml = [];
const ordered = [...inTargets].sort(([a, ea], [b, eb]) => (ea.skipped === 'nom' ? 0 : 1) - (eb.skipped === 'nom' ? 0 : 1) || a.id - b.id);
for (const [r, e] of (SAMPLE ? ordered : ordered.slice(0, 300))) {
  const ours = r.image.filter((i) => LABEL[i.type] && !i.path.startsWith(R2_PATH_PREFIX));
  rowsHtml.push(`<section${e.skipped ? ' class="skip"' : ''}><h2>${html(r.product_code ?? '—')} · ${html(r.local_title)} <small>${html(r.zone)} · ${html(e.regions.join(', '))} · version ${r.id}${e.ss ? ` · ScreenScraper ${e.ss} (${html(e.how)})` : ''}</small></h2>`);
  if (e.skipped) rowsHtml.push(`<p class="why">Pas importée : ${html(e.skipped)}${e.ssNames ? ` — ScreenScraper : « ${html(e.ssNames.join(' », « '))} »` : ''}</p>`);
  rowsHtml.push('<div class="row"><span class="tag">Actuelles</span>');
  for (const i of ours) rowsHtml.push(`<figure><img src="${html(supabaseUrl(i.path))}" loading="lazy"><figcaption>${LABEL[i.type]}${i.uploaded_by ? ' (membre)' : ''}</figcaption></figure>`);
  if (!ours.length) rowsHtml.push('<p class="muted">aucune</p>');
  rowsHtml.push('</div>');
  if (e.images) {
    rowsHtml.push('<div class="row ss"><span class="tag">ScreenScraper</span>');
    for (const k of IMAGE_KINDS) {
      const img = e.images[k.type];
      if (img) rowsHtml.push(`<figure><img src="${html(relative(WORK, join(FILES, img.key)).replace(/\\/g, '/'))}" loading="lazy"><figcaption>${k.label} (${html(img.region)}, ${img.width}×${img.height}, ${Math.round(img.bytes / 1024)} Ko)</figcaption></figure>`);
    }
    rowsHtml.push('</div>');
  }
  rowsHtml.push('</section>');
}
writeFileSync(join(WORK, 'planche.html'), `<!doctype html><meta charset="utf-8"><title>Images ScreenScraper ${CONSOLE.code}</title>
<style>body{font:14px system-ui;margin:24px;background:#f4f2ee;color:#222}h2{margin:28px 0 6px;font-size:15px}small{color:#666;font-weight:400}
.row{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;padding:6px 0 6px 8px;border-left:4px solid #2a7}.row.ss{border-color:#27a;margin-top:6px}
figure{margin:0;text-align:center}img{max-height:240px;max-width:380px;background:#fff;box-shadow:0 1px 4px #0003}
figcaption{font-size:12px;color:#555;margin-top:3px}.tag{writing-mode:vertical-rl;font-size:11px;color:#777}.why{color:#a40}.skip h2{color:#a40}.muted{color:#888}</style>
<h1>Images ScreenScraper — ${html(CONSOLE.name)}${SAMPLE ? ` (échantillon de ${targets.length} versions)` : ''}</h1>
<pre>${html(summary.join('\n'))}</pre>
<p>Vert : images actuelles (Supabase). Bleu : images ScreenScraper converties au format du site, telles qu'envoyées dans R2.
À repérer : boîtes reconstituées (code-barres « UNOFFICIAL », texte légal d'un autre jeu), mauvaise région, mauvais jeu.</p>
${rowsHtml.join('\n')}
<p style="margin-top:40px;color:#666">Images : ScreenScraper (screenscraper.fr), licence CC BY-NC-SA 4.0.</p>`);
console.log(`Planche : ${relative(ROOT, join(WORK, 'planche.html'))}`);

if (stopReason) {
  console.log('\nImport interrompu : relancer la même commande (demain si le quota du jour est atteint).');
  process.exitCode = 2;
} else if (!SAMPLE && inTargets.length === targets.length && !uploadError) {
  writeMigration();
} else if (SAMPLE) {
  console.log('\nÉchantillon terminé : relire la planche avant de lancer toute la console. (Migration : --migration)');
}
