// =====================================================================
// Carte Mémoire · Essai ScreenScraper sur quelques jeux d'une console (PS1)
//
// Rien n'est écrit dans la base : on compare seulement.
//
// 1. Choisit une dizaine de versions du catalogue qui ont un code produit
//    (tirage fixe : 4 PAL, 3 NTSC-U, 3 NTSC-J), ou celles de --codes.
// 2. Retrouve chaque jeu chez ScreenScraper, en cascade :
//      a. jeuInfos par numéro de série (code produit) + système ;
//      b. jeuInfos par nom de fichier Redump, avec sa taille et ses empreintes
//         (crc, md5, sha1 du fichier de la piste 1, tirés du .dat Redump) ;
//      c. jeuRecherche par titre (30 jeux au plus), en gardant le titre identique.
// 3. Compare avec la base : noms par région, dates, éditeur, développeur,
//    genres, résumés FR/EN, joueurs, classification.
// 4. Liste les images de chaque version (recto, verso, tranche, CD, livret,
//    jaquette dépliée…) et les télécharge (dans le cache, ignoré par git).
// 5. Écrit le bilan :
//      docs/screenscraper-essai-<console>.md            (chiffres et tableau, commité)
//      .screenscraper-cache/essai-<console>/details.md  (valeurs complètes)
//      .screenscraper-cache/essai-<console>/planche.html (nos images et les siennes)
//
// Usage (depuis le dossier carte-memoire, après avoir rempli .env.screenscraper) :
//   node scripts/screenscraper-essai.mjs                     → essai sur 10 jeux PS1
//   node scripts/screenscraper-essai.mjs --a-blanc           → compte les requêtes sans les faire
//   node scripts/screenscraper-essai.mjs --codes SCES-00868,SLUS-00067
//   node scripts/screenscraper-essai.mjs --jeux 10 --graine 2026 --livrets 2
//
// Données ScreenScraper : licence CC BY-NC-SA 4.0 (à créditer).
// =====================================================================

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { consoleFromArgs, redumpDatUrl } from './lib/consoles.mjs';
import { normalize, publicApi, readEnv } from './lib/redump.mjs';
import { CACHE_DIR, QuotaError, ROOT, SYSTEM_ID, ScreenScraperError, createClient, loadCredentials, readGame } from './lib/screenscraper.mjs';

const CONSOLE = consoleFromArgs();
const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? fallback : process.argv[i + 1];
};
const DRY = process.argv.includes('--a-blanc');
const COUNT = Number(arg('--jeux', 10));
const SEED = Number(arg('--graine', 2026));
const MANUALS = Number(arg('--livrets', 2)); // les livrets (PDF) peuvent être lourds
const CODES = arg('--codes', '')?.split(',').map((c) => c.trim()).filter(Boolean) ?? [];
const SYSTEM = SYSTEM_ID[CONSOLE.code];
if (!SYSTEM) throw new Error(`Pas d'identifiant ScreenScraper connu pour ${CONSOLE.code}`);
const OUT_DIR = join(CACHE_DIR, `essai-${CONSOLE.slug}`);
const DOC = join(ROOT, 'docs', `screenscraper-essai-${CONSOLE.slug}.md`);
mkdirSync(OUT_DIR, { recursive: true });

// Images qui nous intéressent, dans l'ordre de la planche
const IMAGE_TYPES = [
  ['box-2D', 'recto', 'front'],
  ['box-2D-back', 'verso', 'back'],
  ['box-2D-side', 'tranche', 'spine'],
  ['support-2D', 'CD', 'disc'],
  ['manuel', 'livret', 'manual'],
  ['box-texture', 'jaquette dépliée', null],
  ['box-3D', 'boîte 3D', null],
  ['support-texture', 'étiquette du CD', null],
  ['box-scan', 'scan de la boîte', null],
  ['support-scan', 'scan du CD', null],
];
const DOWNLOAD = new Set(['box-2D', 'box-2D-back', 'box-2D-side', 'support-2D', 'box-texture']);

// Nos régions → régions de ScreenScraper (nomcourt de regionsListe) ; vérifié avec regionsListe
const SS_REGION = {
  FR: 'fr', DE: 'de', GB: 'uk', ES: 'sp', IT: 'it', NL: 'nl', SE: 'se', PT: 'pt', DK: 'dk', FI: 'fi', NO: 'no', PL: 'pl',
  GR: 'gr', AU: 'au', NZ: 'nz', US: 'us', CA: 'ca', BR: 'br', JP: 'jp', KR: 'kr', CN: 'cn', TW: 'tw', HK: 'hk',
  europe: 'eu', 'north-america': 'us', asia: 'asi', world: 'wor',
};
const ZONE_REGION = { PAL: 'eu', 'NTSC-U': 'us', 'NTSC-J': 'jp', region_free: 'wor' };

// ---------------------------------------------------------------------
// Petits outils
// ---------------------------------------------------------------------

// Tirage reproductible
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const codeKey = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, '');
const maxPlayers = (s) => { const n = String(s ?? '').match(/\d+/g); return n ? Math.max(...n.map(Number)) : null; };
const sameName = (a, b) => a && b && normalize(a) === normalize(b);
const looseSame = (a, b) => {
  const [x, y] = [normalize(a ?? ''), normalize(b ?? '')];
  return x && y && (x === y || x.includes(y) || y.includes(x));
};
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n+/g, ' ');
const short = (s, n = 80) => { const t = String(s ?? ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const html = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Comparer deux dates à la précision la plus faible des deux
function compareDates(ours, precision, theirs) {
  if (!theirs) return ours ? 'absent SS' : null;
  if (!ours) return 'SS apporte';
  const len = { day: 10, month: 7, year: 4 }[precision] ?? 10;
  const n = Math.min(len, theirs.length);
  if (ours.slice(0, n) !== theirs.slice(0, n)) return 'contredit';
  return theirs.length > len ? 'SS plus précis' : 'identique';
}

// ---------------------------------------------------------------------
// 1. Le catalogue (API publique, lecture seule)
// ---------------------------------------------------------------------

const env = readEnv();
const api = publicApi(env);
const coverUrl = (path) => `${env.VITE_SUPABASE_URL}/storage/v1/object/public/covers/${path}`;

console.log(`Lecture des versions ${CONSOLE.code} de la base…`);
const [platform] = await api(`platform?select=id&short_name=eq.${CONSOLE.code}`);
const all = [];
for (let offset = 0; ; offset += 1000) {
  const page = await api(`release?select=id,game_id,zone,product_code,edition_type,format&platform_id=eq.${platform.id}&order=id&limit=1000&offset=${offset}`);
  all.push(...page);
  if (page.length < 1000) break;
}
const totals = {
  releases: all.length,
  games: new Set(all.map((r) => r.game_id)).size,
  withCode: all.filter((r) => r.product_code).length,
  standard: all.filter((r) => r.edition_type === 'standard').length,
};

let chosenIds;
if (CODES.length) {
  const wanted = new Set(CODES.map(codeKey));
  chosenIds = all.filter((r) => r.product_code && wanted.has(codeKey(r.product_code))).map((r) => r.id);
  if (chosenIds.length === 0) throw new Error(`Aucune version avec ces codes : ${CODES.join(', ')}`);
} else {
  const rand = mulberry32(SEED);
  const pool = all.filter((r) => r.product_code && r.edition_type === 'standard' && r.format === 'physical')
    .map((r) => ({ r, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.r);
  const quota = { PAL: Math.ceil(COUNT * 0.4), 'NTSC-U': Math.floor(COUNT * 0.3), 'NTSC-J': 0 };
  quota['NTSC-J'] = COUNT - quota.PAL - quota['NTSC-U'];
  const seenGames = new Set();
  chosenIds = [];
  for (const r of pool) {
    if (!quota[r.zone] || seenGames.has(r.game_id)) continue;
    quota[r.zone]--;
    seenGames.add(r.game_id);
    chosenIds.push(r.id);
  }
}

const SELECT = [
  'id', 'local_title', 'product_code', 'zone', 'max_players', 'age_rating', 'edition_type', 'media_count',
  'release_region(release_date,date_precision,region(code))',
  'release_company(role,company(name))',
  'image(type,path)',
  'game(id,title,slug,summary,summary_en,game_developer(company(name)),game_genre(genre(name)))',
].join(',');
const releases = await api(`release?select=${SELECT}&id=in.(${chosenIds.join(',')})&order=zone,id`);
console.log(`  ${releases.length} versions retenues sur ${totals.releases} (${totals.games} jeux).`);

// ---------------------------------------------------------------------
// 2. Le .dat Redump : code produit → fichier de la piste 1 (nom, taille, empreintes)
// ---------------------------------------------------------------------

async function loadRedump() {
  const local = CONSOLE.code === 'PS1' ? join(ROOT, '.redump-import', 'redump.dat') : null;
  const cached = join(CACHE_DIR, 'redump', `${CONSOLE.code}.dat`);
  let text;
  if (local && existsSync(local)) text = readFileSync(local, 'utf8');
  else if (existsSync(cached)) text = readFileSync(cached, 'utf8');
  else {
    console.log('Téléchargement du .dat Redump (libretro-database)…');
    const res = await fetch(redumpDatUrl(CONSOLE));
    if (!res.ok) throw new Error(`.dat Redump : ${res.status}`);
    text = await res.text();
    mkdirSync(join(CACHE_DIR, 'redump'), { recursive: true });
    writeFileSync(cached, text);
  }
  const bySerial = new Map();
  for (const block of text.split(/\ngame \(/).slice(1)) {
    const name = /^\s*name "([^"]+)"/m.exec(block)?.[1];
    const serials = /^\s*serial "([^"]+)"/m.exec(block)?.[1];
    const rom = /rom \( name "([^"]+)" size (\d+) crc ([0-9A-F]+) md5 ([0-9A-F]+) sha1 ([0-9A-F]+)/i.exec(block);
    if (!name || !serials || !rom) continue;
    for (const serial of serials.split(/[,\s]+/).filter(Boolean)) {
      const key = codeKey(serial);
      if (!bySerial.has(key)) bySerial.set(key, { name, rom: rom[1], size: Number(rom[2]), crc: rom[3], md5: rom[4], sha1: rom[5] });
    }
  }
  return bySerial;
}
const redump = await loadRedump();

// ---------------------------------------------------------------------
// 3. ScreenScraper
// ---------------------------------------------------------------------

const client = createClient({ credentials: DRY ? null : loadCredentials(), dryRun: DRY });
let stopReason = null;
const quotasAtStart = await client.start();
if (quotasAtStart) {
  const q = quotasAtStart;
  console.log(`Quotas ScreenScraper : ${q.today}/${q.perDay} requêtes aujourd'hui, ${q.perMinute}/min, ${q.maxThreads} à la fois ; non trouvés ${q.koToday}/${q.koPerDay}.`);
}

// Régions connues de ScreenScraper (une requête, gardée en cache)
const ssRegions = new Map();
try {
  for (const r of Object.values((await client.regionsList()) ?? {})) if (r?.nomcourt) ssRegions.set(r.nomcourt, r.nom_fr ?? r.nom_en ?? r.nomcourt);
} catch (err) {
  if (err instanceof ScreenScraperError && err.stop) throw err;
  console.log(`  regionsListe indisponible (${err.message}) : correspondance des régions sans vérification.`);
}

// Régions de ScreenScraper pour une version, de la plus précise à la plus large
function regionsOf(release) {
  const out = [];
  for (const rr of release.release_region) {
    const r = SS_REGION[rr.region.code];
    if (r && !out.includes(r)) out.push(r);
  }
  for (const r of [ZONE_REGION[release.zone], 'wor']) if (r && !out.includes(r)) out.push(r);
  return out;
}

const results = [];
let serialRejected = false; // si l'API refuse le numéro de série seul (400), on ne le redemande plus

async function findGame(release) {
  const attempts = [];
  let calls = 0; // requêtes de la cascade (cache compris) : sert à chiffrer une console entière
  const code = release.product_code;
  const disc = redump.get(codeKey(code));
  const tries = [];
  if (!serialRejected) tries.push(['numéro de série', { systemeid: SYSTEM, romtype: 'iso', serialnum: code }]);
  if (disc) {
    tries.push(['nom Redump + empreintes', {
      systemeid: SYSTEM, romtype: 'iso', romnom: disc.rom, romtaille: disc.size, crc: disc.crc, md5: disc.md5, sha1: disc.sha1, serialnum: code,
    }]);
  }
  for (const [how, params] of tries) {
    try {
      calls++;
      const jeu = await client.gameInfos(params);
      attempts.push(`${how} : ${jeu === undefined ? 'à blanc' : jeu ? 'trouvé' : 'non trouvé'}`);
      if (jeu === undefined) return { how: null, attempts, calls, game: undefined, disc };
      if (jeu) return { how, attempts, calls, game: readGame(jeu), disc };
    } catch (err) {
      if (err instanceof ScreenScraperError && err.status === 400) {
        attempts.push(`${how} : refusé (400)`);
        if (how === 'numéro de série') serialRejected = true;
        continue;
      }
      throw err;
    }
  }
  // Recherche par nom
  const names = [release.local_title, release.game.title];
  calls++;
  const found = await client.searchGames(release.local_title, SYSTEM);
  if (found === undefined) { attempts.push('recherche : à blanc'); return { how: null, attempts, calls, game: undefined, disc }; }
  const games = found.filter((j) => j?.id).map(readGame);
  const exact = games.find((g) => Object.values(g.names).some((n) => names.some((m) => sameName(n, m))));
  attempts.push(`recherche « ${release.local_title} » : ${games.length} résultat(s)${exact ? ', titre identique' : ''}`);
  if (exact) return { how: 'recherche par nom', attempts, calls, game: exact, disc };
  return { how: null, attempts, calls, game: null, disc, proposals: games.slice(0, 3).map((g) => `${g.names.ss ?? Object.values(g.names)[0]} (id ${g.id})`) };
}

// Comparaison d'une version avec le jeu ScreenScraper
function compare(release, g) {
  const regions = regionsOf(release);
  const pick = (map) => { for (const r of regions) if (map[r]) return [r, map[r]]; return [null, null]; };
  const out = {};

  // Nom dans la région de la version (sinon le nom ScreenScraper « ss »)
  const [nameRegion, regionalName] = pick(g.names);
  const ssName = regionalName ?? g.names.ss ?? null;
  out.nom = {
    ours: release.local_title,
    theirs: ssName ? `${ssName} (${nameRegion ?? 'ss'})` : null,
    status: !ssName ? 'absent SS' : sameName(ssName, release.local_title) ? 'identique' : looseSame(ssName, release.local_title) ? 'variante' : 'différent',
  };

  // Dates : chacune de nos régions, puis la zone
  const dateStatus = [];
  const dateParts = [];
  for (const rr of release.release_region) {
    const r = SS_REGION[rr.region.code];
    const theirs = (r && g.dates[r]) || g.dates[ZONE_REGION[release.zone]] || null;
    const s = compareDates(rr.release_date, rr.date_precision, theirs);
    if (s) { dateStatus.push(s); dateParts.push(`${rr.region.code} ${rr.release_date ?? '—'} / ${theirs ?? '—'}`); }
  }
  if (release.release_region.length === 0) {
    const theirs = g.dates[ZONE_REGION[release.zone]] ?? null;
    if (theirs) { dateStatus.push('SS apporte'); dateParts.push(`(aucune région) — / ${theirs}`); }
  }
  const worst = ['contredit', 'SS apporte', 'SS plus précis', 'identique', 'absent SS'].find((s) => dateStatus.includes(s)) ?? 'absent des deux';
  out.dates = { ours: dateParts.join(' ; ') || '—', theirs: Object.entries(g.dates).map(([r, d]) => `${r} ${d}`).join(', ') || null, status: worst };

  // Éditeur (par version) et développeur (par jeu)
  const publishers = release.release_company.filter((c) => c.role === 'publisher').map((c) => c.company.name);
  out.editeur = {
    ours: publishers.join(', ') || null, theirs: g.publisher,
    status: !g.publisher ? 'absent SS' : !publishers.length ? 'SS apporte' : publishers.some((p) => looseSame(p, g.publisher)) ? 'identique' : 'différent',
  };
  const developers = release.game.game_developer.map((d) => d.company.name);
  out.developpeur = {
    ours: developers.join(', ') || null, theirs: g.developer,
    status: !g.developer ? 'absent SS' : !developers.length ? 'SS apporte' : developers.some((d) => looseSame(d, g.developer)) ? 'identique' : 'différent',
  };

  // Genres : deux classements différents, on les montre côte à côte
  const ourGenres = release.game.game_genre.map((x) => x.genre.name);
  const theirGenres = g.genres.map((x) => x.names.fr ?? x.names.en).filter(Boolean);
  out.genres = { ours: ourGenres.join(', ') || null, theirs: theirGenres.join(', ') || null, status: !theirGenres.length ? 'absent SS' : !ourGenres.length ? 'SS apporte' : 'les deux' };

  // Résumés
  for (const [key, ours, lang] of [['resume_fr', release.game.summary, 'fr'], ['resume_en', release.game.summary_en, 'en']]) {
    const theirs = g.synopsis[lang] ?? null;
    out[key] = { ours: ours ? short(ours) : null, theirs: theirs ? short(theirs) : null, status: !theirs ? 'absent SS' : !ours ? 'SS apporte' : 'les deux' };
  }

  // Joueurs
  const n = maxPlayers(g.players);
  out.joueurs = { ours: release.max_players, theirs: g.players, status: n === null ? 'absent SS' : release.max_players === null ? 'SS apporte' : n === release.max_players ? 'identique' : 'différent' };

  // Classification (PEGI, ESRB, CERO…)
  const classes = Object.entries(g.classifications).map(([t, v]) => `${t} ${v}`).join(', ');
  out.classification = { ours: release.age_rating, theirs: classes || null, status: !classes ? 'absent SS' : !release.age_rating ? 'SS apporte' : 'les deux' };
  return out;
}

// Images : pour chaque type, la région la plus proche de la version
function imagesFor(release, g) {
  const regions = regionsOf(release);
  const ours = new Set(release.image.map((i) => i.type));
  return IMAGE_TYPES.map(([type, label, ourType]) => {
    const list = g.medias.filter((m) => m.type === type);
    const best = regions.map((r) => list.find((m) => m.region === r)).find(Boolean) ?? null;
    return {
      type, label, ourType,
      weHave: ourType ? ours.has(ourType) : null,
      regions: [...new Set(list.map((m) => m.region ?? '?'))],
      best,
      other: best ? null : list[0] ?? null, // une autre région, à défaut
    };
  });
}

let sharp = null;
try { sharp = (await import('sharp')).default; } catch { /* dimensions non mesurées */ }

let manualsLeft = MANUALS;
try {
  for (const [i, release] of releases.entries()) {
    console.log(`[${i + 1}/${releases.length}] ${release.product_code} · ${release.local_title} (${release.zone})`);
    const found = await findGame(release);
    const row = { release, ...found, fields: null, images: null };
    results.push(row);
    for (const a of found.attempts) console.log(`    ${a}`);
    if (!found.game) continue;
    row.fields = compare(release, found.game);
    row.images = imagesFor(release, found.game);
    // Téléchargement : recto, verso, tranche, CD, jaquette dépliée ; quelques livrets
    for (const img of row.images) {
      const m = img.best ?? img.other;
      if (!m) continue;
      const wanted = DOWNLOAD.has(img.type) || (img.type === 'manuel' && manualsLeft > 0);
      if (!wanted) continue;
      if (img.type === 'manuel') manualsLeft--;
      try {
        const file = await client.mediaFromUrl(m.url);
        if (file === undefined) { img.file = 'à blanc'; continue; }
        img.file = file;
        if (file && sharp && file.contentType.startsWith('image/')) {
          const meta = await sharp(file.path).metadata();
          img.dims = `${meta.width}×${meta.height}`;
          // Poids au format du site (web/src/lib/images.ts) : recto 480 × 672 WebP q72, le reste 1000 px q80
          const [w, h, quality] = img.type === 'box-2D' ? [480, 672, 72] : [1000, 1000, 80];
          img.webpBytes = (await sharp(file.path).resize({ width: w, height: h, fit: 'inside', withoutEnlargement: true }).webp({ quality, effort: 6 }).toBuffer()).length;
        }
      } catch (err) {
        if (err instanceof ScreenScraperError && err.stop) throw err;
        img.error = err.message;
      }
    }
    const have = row.images.filter((x) => x.best).map((x) => x.label);
    console.log(`    → ${found.game.names.ss ?? ''} (id ${found.game.id}) ; images dans sa région : ${have.join(', ') || 'aucune'}`);
  }
} catch (err) {
  if (!(err instanceof ScreenScraperError)) throw err;
  stopReason = err.message;
  console.log(`\n${err instanceof QuotaError ? 'ARRÊT NET' : 'ARRÊT'} : ${err.message}`);
}

// ---------------------------------------------------------------------
// 4. Bilan
// ---------------------------------------------------------------------

const stats = client.stats();
const done = results.filter((r) => r.game !== undefined);
const foundRows = results.filter((r) => r.game);
const by = (how) => foundRows.filter((r) => r.how === how).length;
const FIELDS = [['nom', 'Nom dans la région'], ['dates', 'Dates de sortie'], ['editeur', 'Éditeur'], ['developpeur', 'Développeur'], ['genres', 'Genres'], ['resume_fr', 'Résumé FR'], ['resume_en', 'Résumé EN'], ['joueurs', 'Joueurs'], ['classification', 'Classification']];
const STATUSES = ['identique', 'variante', 'SS plus précis', 'SS apporte', 'les deux', 'différent', 'contredit', 'absent SS', 'absent des deux'];

// Coût d'une console entière : une fiche par jeu (cascade moyenne observée), puis pour CHAQUE version
// les images de sa région exacte (jamais celles d'une autre région) : recto (il remplace le nôtre),
// verso, tranche, CD. Les jaquettes dépliées et boîtes 3D, téléchargées pour l'essai, ne sont
// pas comptées : on ne les garderait pas.
const perGame = done.length ? done.reduce((s, r) => s + (r.calls ?? 1), 0) / done.length : 1;
const IMPORT = ['box-2D', 'box-2D-back', 'box-2D-side', 'support-2D'];
const wanted = (r, x) => IMPORT.includes(x.type) && Boolean(x.best);
const imageKinds = foundRows.length ? foundRows.reduce((s, r) => s + r.images.filter((x) => wanted(r, x)).length, 0) / foundRows.length : 3;
// Poids moyen au format du site, par type, mesuré sur les images de l'essai
const avgWebp = Object.fromEntries(IMPORT.map((t) => {
  const v = foundRows.map((r) => r.images.find((x) => x.type === t)?.webpBytes).filter(Boolean);
  return [t, v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0];
}));
const storageBytes = foundRows.length
  ? (totals.standard / foundRows.length) * foundRows.reduce((s, r) => s + r.images.filter((x) => wanted(r, x)).reduce((t, x) => t + (avgWebp[x.type] ?? 0), 0), 0)
  : 0;
const manualRows = foundRows.map((r) => r.images.find((x) => x.type === 'manuel')?.best).filter(Boolean);
const manualRate = foundRows.length ? manualRows.length / foundRows.length : 0;
const manualAvg = manualRows.length ? manualRows.reduce((s, m) => s + (m.size ?? 0), 0) / manualRows.length : 0;
const estimate = {
  infos: Math.round(totals.games * perGame),
  images: Math.round(totals.standard * imageKinds),
  manuals: Math.round(totals.games * manualRate),
};
estimate.total = estimate.infos + estimate.images + estimate.manuals;
const mb = (b) => Math.round(b / 1048576);
const q = client.quotas;
const perDayUsable = q?.perDay ? Math.max(1, q.perDay - 100) : null;
const interval = client.intervalMs() / 1000;

const lines = [];
const p = (s = '') => lines.push(s);
p(`# Essai ScreenScraper — ${CONSOLE.name} (${CONSOLE.code})`);
p();
p(`Essai du ${new Date().toISOString().slice(0, 10)} sur ${results.length} versions du catalogue${CODES.length ? ' (codes choisis)' : ` (tirage fixe, graine ${SEED} : PAL, NTSC-U et NTSC-J)`}. Rien n'a été écrit dans la base.`);
if (DRY) p('\n**Mode à blanc** : aucune requête faite, seulement comptées (le cache a servi quand il existait).');
if (stopReason) p(`\n**Essai interrompu** : ${stopReason}`);
p();
p('## En bref');
p();
p(`- Jeux retrouvés : **${foundRows.length} / ${done.length}**${done.length ? ` (${Math.round((100 * foundRows.length) / done.length)} %)` : ''} — par numéro de série : ${by('numéro de série')}, par nom Redump + empreintes : ${by('nom Redump + empreintes')}, par recherche de nom : ${by('recherche par nom')}.`);
if (serialRejected) p('- Le numéro de série seul est **refusé** par l\'API (400) : il faut l\'envoyer avec un nom de fichier, une taille et une empreinte.');
p(`- Requêtes de l'essai : **${stats.network + stats.cache + stats.dry}** au total, dont ${stats.network} envoyées cette fois et ${stats.cache} relues dans le cache (déjà payées lors d'un passage précédent)${DRY ? `, ${stats.dry} comptées à blanc` : ''}. Jeux « non trouvés » cette fois : ${stats.notFound}. Envoyées cette fois, par point d'entrée : ${Object.entries(stats.byEndpoint).map(([e, n]) => `${e} ${n}`).join(', ') || '—'}.`);
if (q) p(`- Quotas du compte : ${q.perDay} requêtes par jour, ${q.perMinute} par minute, ${q.maxThreads} à la fois (utilisées aujourd'hui : ${q.today}) ; « non trouvés » : ${q.koPerDay} par jour.`);
p();
p('## Ce que ScreenScraper apporte ou contredit (champ par champ)');
p();
const used = STATUSES.filter((s) => foundRows.some((r) => FIELDS.some(([k]) => r.fields[k].status === s)));
p(`| Champ | ${used.join(' | ')} |`);
p(`|---|${used.map(() => '---:').join('|')}|`);
for (const [k, label] of FIELDS) p(`| ${label} | ${used.map((s) => foundRows.filter((r) => r.fields[k].status === s).length || '').join(' | ')} |`);
p();
p('« SS apporte » : nous n\'avons rien et ScreenScraper a une valeur. « Différent » / « contredit » : les deux ont une valeur qui ne concorde pas (à relire, ce n\'est pas toujours une erreur de leur côté). « Les deux » : deux textes ou deux classements à comparer à l\'œil.');
p();
p('## Images (région la plus proche de la version)');
p();
p('| Image | Dans la région | Autre région seulement | Absente | Nous l\'avons déjà | Taille type |');
p('|---|---:|---:|---:|---:|---|');
for (const [type, label, ourType] of IMAGE_TYPES) {
  const rows = foundRows.map((r) => r.images.find((x) => x.type === type));
  const dims = rows.map((x) => x.dims).filter(Boolean);
  p(`| ${label} (\`${type}\`) | ${rows.filter((x) => x.best).length} | ${rows.filter((x) => !x.best && x.other).length} | ${rows.filter((x) => !x.best && !x.other).length} | ${ourType ? rows.filter((x) => x.weHave).length : '—'} | ${dims.length ? dims.slice(0, 3).join(', ') : '—'} |`);
}
p();
p('## Jeu par jeu');
p();
p('| Code | Titre (base) | Zone | Trouvé par | Nom | Dates | Éditeur | Dév. | Résumé FR / EN | Joueurs | Recto · verso · tranche · CD · livret |');
p('|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of results) {
  const f = r.fields;
  const imgs = r.images ? ['box-2D', 'box-2D-back', 'box-2D-side', 'support-2D', 'manuel'].map((t) => { const x = r.images.find((i) => i.type === t); return x.best ? '✔' : x.other ? `(${x.other.region})` : '✘'; }).join(' · ') : '';
  p(`| ${r.release.product_code} | ${cell(r.release.local_title)} | ${r.release.zone} | ${r.game === undefined ? 'à blanc' : r.how ?? '**non trouvé**'} | ${f ? f.nom.status : ''} | ${f ? f.dates.status : ''} | ${f ? f.editeur.status : ''} | ${f ? f.developpeur.status : ''} | ${f ? `${f.resume_fr.status} / ${f.resume_en.status}` : ''} | ${f ? f.joueurs.status : ''} | ${imgs} |`);
}
p();
p(`## Coût d'une console entière (${CONSOLE.code})`);
p();
p(`Catalogue : ${totals.games} jeux, ${totals.releases} versions (${totals.standard} éditions standard, ${totals.withCode} avec un code produit).`);
p();
p(`- Fiches : ${totals.games} jeux × ${perGame.toFixed(2)} requête(s) par jeu (cascade observée) ≈ **${estimate.infos}** requêtes.`);
p(`- Images de chaque version, dans sa région exacte (recto, qui remplace le nôtre, verso, tranche, CD) : ${totals.standard} versions × ${imageKinds.toFixed(1)} image(s) ≈ **${estimate.images}** requêtes.`);
p(`- Livrets (PDF, région exacte) : ${totals.games} jeux × ${(100 * manualRate).toFixed(0)} % ≈ **${estimate.manuals}** requêtes.`);
p(`- Total ≈ **${estimate.total}** requêtes${perDayUsable ? `, soit **${Math.ceil(estimate.total / perDayUsable)} jour(s)** au quota actuel (${perDayUsable} par jour en gardant une marge)` : ''}, et environ ${Math.ceil((estimate.total * interval) / 3600)} h de téléchargement à une requête toutes les ${interval} s.`);
p();
p(`Stockage au format du site (WebP : recto 480 px q72, le reste 1 000 px q80) : ${IMPORT.map((t) => `${IMAGE_TYPES.find(([x]) => x === t)[1]} ${Math.round(avgWebp[t] / 1024)} Ko`).join(', ')} en moyenne → **≈ ${mb(storageBytes)} Mo** pour les images de la console${manualAvg ? ` ; livrets : ${(manualAvg / 1048576).toFixed(1)} Mo en moyenne → ≈ ${Math.round((estimate.manuals * manualAvg) / 1073741824)} Go s'ils étaient tous gardés` : ''}.`);
p();
p('---');
p('Données : [ScreenScraper](https://www.screenscraper.fr/), licence CC BY-NC-SA 4.0. Valeurs complètes et planche d\'images : `.screenscraper-cache/` (non suivi par git).');
writeFileSync(DOC, `${lines.join('\n')}\n`);

// Détails complets (non suivis par git)
const d = [];
d.push(`# Essai ScreenScraper — détails (${CONSOLE.code})`, '');
for (const r of results) {
  d.push(`## ${r.release.product_code} · ${r.release.local_title} (${r.release.zone})`, '');
  d.push(`- Jeu de la base : ${r.release.game.title} — https://cartememoire.fr/jeu/${r.release.game.slug ?? r.release.game.id}`);
  d.push(`- Redump : ${r.disc ? `${r.disc.name} (${r.disc.rom}, ${r.disc.size} octets)` : 'pas dans le .dat'}`);
  for (const a of r.attempts ?? []) d.push(`- ${a}`);
  if (r.proposals?.length) d.push(`- Propositions de la recherche : ${r.proposals.join(' ; ')}`);
  if (r.game) {
    d.push(`- ScreenScraper : id ${r.game.id}, noms ${Object.entries(r.game.names).map(([k, v]) => `${k} « ${v} »`).join(', ')}`, '');
    d.push('| Champ | Base | ScreenScraper | Bilan |', '|---|---|---|---|');
    for (const [k, label] of FIELDS) { const f = r.fields[k]; d.push(`| ${label} | ${cell(f.ours ?? '—')} | ${cell(f.theirs ?? '—')} | ${f.status} |`); }
    d.push('', '| Image | Régions chez ScreenScraper | Retenue | Fichier |', '|---|---|---|---|');
    for (const x of r.images) {
      const m = x.best ?? x.other;
      d.push(`| ${x.label} | ${x.regions.join(', ') || '—'} | ${m ? `${m.region}${x.best ? '' : ' (autre région)'}${m.size ? `, ${Math.round(m.size / 1024)} Ko` : ''}` : '—'} | ${x.file?.path ? `${relative(OUT_DIR, x.file.path).replace(/\\/g, '/')}${x.dims ? ` (${x.dims})` : ''}` : x.error ?? (x.file === null ? 'NOMEDIA' : '')} |`);
    }
  }
  d.push('');
}
writeFileSync(join(OUT_DIR, 'details.md'), `${d.join('\n')}\n`);

// Planche : nos images et celles de ScreenScraper, côte à côte
const OUR_LABEL = { front: 'recto', back: 'verso', spine: 'tranche', disc: 'CD', manual: 'livret' };
const pl = [`<!doctype html><meta charset="utf-8"><title>Essai ScreenScraper ${CONSOLE.code}</title>
<style>body{font:14px system-ui;margin:24px;background:#f4f2ee;color:#222}h2{margin:32px 0 8px;font-size:16px}
.row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}.row figure{margin:0;text-align:center}
img{max-height:260px;max-width:420px;background:#fff;box-shadow:0 1px 4px #0003}figcaption{font-size:12px;color:#555;margin-top:4px}
.ours{border-left:4px solid #2a7;padding-left:8px}.ss{border-left:4px solid #27a;padding-left:8px;margin-top:8px}</style>
<h1>Essai ScreenScraper — ${html(CONSOLE.name)}</h1><p>Vert : nos images. Bleu : ScreenScraper (CC BY-NC-SA 4.0).</p>`];
for (const r of results) {
  pl.push(`<h2>${html(r.release.product_code)} · ${html(r.release.local_title)} (${html(r.release.zone)}) — ${html(r.how ?? 'non trouvé')}</h2>`);
  pl.push('<div class="row ours">');
  for (const img of r.release.image.filter((i) => OUR_LABEL[i.type])) pl.push(`<figure><img src="${html(coverUrl(img.path))}" loading="lazy"><figcaption>${OUR_LABEL[img.type]} (base)</figcaption></figure>`);
  if (!r.release.image.length) pl.push('<p>Aucune image dans la base.</p>');
  pl.push('</div><div class="row ss">');
  for (const x of r.images ?? []) {
    if (!x.file?.path) continue;
    const src = relative(OUT_DIR, x.file.path).replace(/\\/g, '/');
    const m = x.best ?? x.other;
    pl.push(x.file.contentType === 'application/pdf'
      ? `<figure><a href="${html(src)}">livret (PDF, ${Math.round(x.file.bytes / 1024)} Ko)</a><figcaption>${html(m.region)}</figcaption></figure>`
      : `<figure><img src="${html(src)}" loading="lazy"><figcaption>${html(x.label)} (${html(m.region)}${x.dims ? `, ${x.dims}` : ''})</figcaption></figure>`);
  }
  pl.push('</div>');
}
pl.push('<p style="margin-top:40px;color:#666">Images : ScreenScraper (screenscraper.fr), licence CC BY-NC-SA 4.0.</p>');
writeFileSync(join(OUT_DIR, 'planche.html'), pl.join('\n'));

console.log(`\nBilan : ${relative(ROOT, DOC)}`);
console.log(`Détails : ${relative(ROOT, join(OUT_DIR, 'details.md'))} ; planche : ${relative(ROOT, join(OUT_DIR, 'planche.html'))}`);
console.log(`Requêtes : ${stats.network} faites, ${stats.cache} en cache${DRY ? `, ${stats.dry} à blanc` : ''}.`);
if (stopReason) process.exitCode = 2;
