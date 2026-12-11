// =====================================================================
// Client de l'API ScreenScraper v2 (https://www.screenscraper.fr/webapi2.php)
//
// Pour les scripts de scripts/ SEULEMENT, jamais pour le site public.
//
// - Identifiants lus dans .env.screenscraper (rempli par l'utilisateur, ignoré
//   par git) : jamais affichés, journalisés, mis en cache ni passés en ligne de
//   commande. Toute URL ou erreur écrite quelque part passe par maskSecrets().
// - Quotas : ssuserInfos d'abord (maxthreads, maxrequestspermin,
//   maxrequestsperday, requeststoday…), puis UNE requête à la fois, espacées
//   pour respecter le débit par minute, et arrêt avant le quota du jour.
// - 429/430/431 (quota dépassé) : arrêt net, plus aucune requête.
//   401/403/423/426… : arrêt propre (erreur claire, plus aucune requête).
//   400 (requête mal formée) : erreur pour CETTE requête seulement.
//   404 : « jeu non trouvé », réponse normale (null), mise en cache aussi.
// - Cache disque (.screenscraper-cache/, ignoré par git) : chaque réponse JSON
//   et chaque média, pour ne jamais redemander la même chose. Les identifiants
//   sont effacés des réponses avant l'écriture (les URL de médias les contiennent).
// - Mode « à blanc » (dryRun) : compte les requêtes sans les faire (le cache
//   sert quand même, il ne coûte rien).
//
// Données sous licence CC BY-NC-SA 4.0 : créditer ScreenScraper. Utilisation
// permise seulement dans une application entièrement gratuite.
// =====================================================================

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const ROOT = join(import.meta.dirname, '..', '..');
export const API_BASE = 'https://api.screenscraper.fr/api2/';
export const CREDENTIALS_FILE = join(ROOT, '.env.screenscraper');
export const CACHE_DIR = join(ROOT, '.screenscraper-cache');

// Identifiant ScreenScraper des systèmes (voir systemesListe.php)
export const SYSTEM_ID = { PS1: 57, PS2: 58, PS3: 59, PSP: 61, DC: 23, SAT: 22, N64: 14, GC: 13 };

// Clé du fichier → paramètre de l'API
const KEYS = { SS_DEVID: 'devid', SS_DEVPASSWORD: 'devpassword', SS_SOFTNAME: 'softname', SS_SSID: 'ssid', SS_SSPASSWORD: 'sspassword' };
const REQUIRED = ['SS_DEVID', 'SS_DEVPASSWORD', 'SS_SOFTNAME'];
// Paramètres d'identification : jamais dans la clé du cache, jamais en clair dans un journal
const CREDENTIAL_PARAMS = ['devid', 'devpassword', 'softname', 'ssid', 'sspassword', 'devdebugpassword'];
// Compte commun réservé à JELOS : interdit
const FORBIDDEN_ACCOUNT = /^jelos$/i;

// Quota dépassé (nombre de threads, requêtes par minute, quota du jour, trop de roms inconnues)
const QUOTA_STATUS = new Set([429, 430, 431]);
const STATUS_TEXT = {
  400: 'requête mal formée',
  401: 'API fermée aux non-membres ou serveur saturé',
  403: 'identifiants développeur refusés',
  404: 'jeu non trouvé',
  423: 'API fermée (problème grave du serveur)',
  426: 'logiciel refusé (liste noire ou version obsolète)',
  429: 'trop de requêtes à la fois ou par minute',
  430: 'quota du jour dépassé',
  431: 'trop de roms inconnues aujourd\'hui',
};

export class ScreenScraperError extends Error {
  constructor(message, { status = null, endpoint = null, stop = false } = {}) {
    super(message);
    this.name = 'ScreenScraperError';
    this.status = status;
    this.endpoint = endpoint;
    this.stop = stop; // le client refuse toute nouvelle requête
  }
}
export class QuotaError extends ScreenScraperError {
  constructor(message, opts) {
    super(message, { ...opts, stop: true });
    this.name = 'QuotaError';
  }
}

// ---------------------------------------------------------------------
// Identifiants
// ---------------------------------------------------------------------

// Lit .env.screenscraper. Les messages d'erreur ne citent que les NOMS des clés.
export function loadCredentials(file = CREDENTIALS_FILE) {
  if (!existsSync(file)) {
    throw new Error('Fichier .env.screenscraper absent : copier .env.screenscraper.example en .env.screenscraper et le remplir soi-même.');
  }
  const values = {};
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const key = line.slice(0, line.indexOf('=')).trim();
    let value = line.slice(line.indexOf('=') + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (key in KEYS && value) values[key] = value;
  }
  const missing = REQUIRED.filter((k) => !values[k]);
  if (missing.length) throw new Error(`.env.screenscraper incomplet : ${missing.join(', ')} manquant(s).`);
  if (Boolean(values.SS_SSID) !== Boolean(values.SS_SSPASSWORD)) {
    throw new Error('.env.screenscraper : SS_SSID et SS_SSPASSWORD vont ensemble (les deux ou aucun).');
  }
  if ([values.SS_DEVID, values.SS_SSID].some((v) => v && FORBIDDEN_ACCOUNT.test(v))) {
    throw new Error('.env.screenscraper : le compte commun « jelos » est réservé à JELOS, il ne faut pas l\'utiliser.');
  }
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [KEYS[k], v]));
}

// Efface les identifiants d'un texte : paramètres d'URL (devid=…, devpassword=…) et
// valeurs en clair (sous toutes leurs formes : brute, encodée pour une URL, échappée en JSON)
export function maskSecrets(text, credentials = {}) {
  let out = String(text).replace(
    new RegExp(`((?:[?&]|\\\\u0026)(?:${CREDENTIAL_PARAMS.join('|')})=)[^&"'\\s\\\\]*`, 'gi'),
    '$1***',
  );
  const secrets = ['devpassword', 'sspassword', 'devid', 'ssid', 'devdebugpassword']
    .map((k) => credentials[k]).filter((v) => typeof v === 'string' && v.length >= 3);
  for (const secret of secrets) {
    for (const form of new Set([secret, encodeURIComponent(secret), JSON.stringify(secret).slice(1, -1)])) {
      out = out.split(form).join('***');
    }
  }
  return out;
}

// ---------------------------------------------------------------------
// Petits outils
// ---------------------------------------------------------------------

const realSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toNumber = (v) => (v === undefined || v === null || v === '' ? null : Number(v));

// Clé de cache : le point d'entrée et ses paramètres triés, sans les identifiants
export function cacheKey(endpoint, params) {
  const clean = Object.entries(params)
    .filter(([k, v]) => !CREDENTIAL_PARAMS.includes(k) && k !== 'output' && v !== undefined && v !== null && v !== '')
    .map(([k, v]) => [k, String(v)])
    .sort(([a], [b]) => a.localeCompare(b));
  const hash = createHash('sha1').update(`${endpoint}?${JSON.stringify(clean)}`).digest('hex');
  return { hash, params: Object.fromEntries(clean) };
}

// Les quotas de response.ssuser (la doc écrit aussi « maxrequestsperdmin »)
export function readQuotas(ssuser) {
  if (!ssuser) return null;
  return {
    maxThreads: toNumber(ssuser.maxthreads),
    perMinute: toNumber(ssuser.maxrequestspermin ?? ssuser.maxrequestsperdmin),
    perDay: toNumber(ssuser.maxrequestsperday),
    today: toNumber(ssuser.requeststoday),
    koPerDay: toNumber(ssuser.maxrequestskoperday),
    koToday: toNumber(ssuser.requestskotoday),
    maxDownloadKbps: toNumber(ssuser.maxdownloadspeed),
  };
}

function writeJson(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);
}

// ---------------------------------------------------------------------
// Le client
// ---------------------------------------------------------------------

export function createClient({
  credentials,
  cacheDir = CACHE_DIR,
  fetch = globalThis.fetch,
  sleep = realSleep,
  now = Date.now,
  dryRun = false,
  log = (m) => console.log(m),
  minIntervalMs = 1200, // même avec un gros quota par minute, pas plus vite qu'une requête toutes les 1,2 s
  dailyMargin = 100, // on s'arrête avant le quota du jour, pour laisser de la marge à l'utilisateur
  retries = 2, // erreurs du serveur (5xx) ou du réseau : nouveaux essais, puis arrêt
  retryWaitMs = 30_000,
  userAgent = 'carte-memoire-scripts/1.0',
} = {}) {
  if (!dryRun && !credentials) throw new Error('Client ScreenScraper : identifiants manquants (loadCredentials()).');
  const creds = credentials ?? {};
  const mask = (t) => maskSecrets(t, creds);

  let quotas = null;
  let stopped = null; // raison de l'arrêt : plus aucune requête
  let queue = Promise.resolve();
  let lastRequestAt = -Infinity;
  let inFlight = 0;
  const stats = { network: 0, cache: 0, dry: 0, notFound: 0, failed: 0, byEndpoint: {}, maxInFlight: 0 };

  const intervalMs = () => Math.max(minIntervalMs, quotas?.perMinute ? Math.ceil(60_000 / quotas.perMinute) : 0);

  // Une requête à la fois : chaque appel attend la fin du précédent
  function serial(task) {
    const run = queue.then(task, task);
    queue = run.catch(() => {});
    return run;
  }

  function checkBudget(endpoint) {
    if (stopped) throw new ScreenScraperError(`ScreenScraper arrêté : ${stopped}`, { endpoint, stop: true });
    if (!quotas) return;
    if (quotas.perDay !== null && quotas.today !== null && quotas.today >= quotas.perDay - dailyMargin) {
      stopped = `quota du jour presque atteint (${quotas.today}/${quotas.perDay}, marge ${dailyMargin})`;
      throw new QuotaError(`ScreenScraper : ${stopped}`, { endpoint });
    }
    if (quotas.koPerDay !== null && quotas.koToday !== null && quotas.koToday >= quotas.koPerDay - Math.min(dailyMargin, Math.floor(quotas.koPerDay / 10))) {
      stopped = `quota du jour des jeux non trouvés presque atteint (${quotas.koToday}/${quotas.koPerDay})`;
      throw new QuotaError(`ScreenScraper : ${stopped}`, { endpoint });
    }
  }

  function buildUrl(endpoint, params, { json = true } = {}) {
    const url = new URL(endpoint, API_BASE);
    for (const k of ['devid', 'devpassword', 'softname', 'ssid', 'sspassword']) if (creds[k]) url.searchParams.set(k, creds[k]);
    if (json) url.searchParams.set('output', 'json');
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    return url;
  }

  // Envoi réel : espacement, une seule requête en cours, nouveaux essais sur 5xx/réseau
  async function send(endpoint, url) {
    for (let attempt = 0; ; attempt++) {
      checkBudget(endpoint);
      const wait = lastRequestAt + intervalMs() - now();
      if (wait > 0) await sleep(wait);
      lastRequestAt = now();
      inFlight++;
      stats.maxInFlight = Math.max(stats.maxInFlight, inFlight);
      stats.network++;
      stats.byEndpoint[endpoint] = (stats.byEndpoint[endpoint] ?? 0) + 1;
      if (quotas?.today !== null && quotas?.today !== undefined) quotas.today++;
      let res;
      try {
        res = await fetch(url, { headers: { 'User-Agent': userAgent } });
      } catch (err) {
        inFlight--;
        if (attempt < retries) {
          log(`  ScreenScraper : réseau indisponible (${mask(err.message)}), nouvel essai dans ${retryWaitMs / 1000} s`);
          await sleep(retryWaitMs);
          continue;
        }
        stats.failed++;
        stopped = 'réseau indisponible';
        throw new ScreenScraperError(`ScreenScraper : réseau indisponible pour ${mask(url)} (${mask(err.message)})`, { endpoint, stop: true });
      }
      inFlight--;
      if (res.status >= 500 && attempt < retries) {
        log(`  ScreenScraper : serveur occupé (${res.status}), nouvel essai dans ${retryWaitMs / 1000} s`);
        await sleep(retryWaitMs);
        continue;
      }
      return res;
    }
  }

  // Erreur HTTP → arrêt net (quota), arrêt propre (autres 4xx, 5xx) ou erreur de cette requête (400)
  async function fail(endpoint, url, res) {
    stats.failed++;
    const body = mask((await res.text().catch(() => '')).slice(0, 200).trim());
    const what = `${res.status} ${STATUS_TEXT[res.status] ?? 'erreur'}${body ? ` — « ${body} »` : ''}`;
    if (QUOTA_STATUS.has(res.status)) {
      stopped = `quota dépassé (${what})`;
      throw new QuotaError(`ScreenScraper : ${stopped}. Arrêt net. (${mask(url)})`, { status: res.status, endpoint });
    }
    if (res.status === 400) {
      throw new ScreenScraperError(`ScreenScraper : ${what} (${mask(url)})`, { status: 400, endpoint });
    }
    stopped = what;
    throw new ScreenScraperError(`ScreenScraper : ${what}. Arrêt. (${mask(url)})`, { status: res.status, endpoint, stop: true });
  }

  // Requête JSON, mise en cache (réponse ou « non trouvé »)
  function request(endpoint, params = {}, { cache = true } = {}) {
    return serial(async () => {
      const { hash, params: keyParams } = cacheKey(endpoint, params);
      const file = join(cacheDir, 'json', endpoint.replace(/\.php$/, ''), `${hash}.json`);
      if (cache && existsSync(file)) {
        stats.cache++;
        const cached = JSON.parse(readFileSync(file, 'utf8'));
        return cached.status === 404 ? null : cached.body;
      }
      if (dryRun) {
        if (stopped) throw new ScreenScraperError(`ScreenScraper arrêté : ${stopped}`, { endpoint, stop: true });
        stats.dry++;
        stats.byEndpoint[endpoint] = (stats.byEndpoint[endpoint] ?? 0) + 1;
        return undefined; // « inconnu » : la requête n'a pas été faite
      }
      const url = buildUrl(endpoint, params);
      for (let attempt = 0; ; attempt++) {
        const res = await send(endpoint, url);
        if (res.status === 404) {
          stats.notFound++;
          if (quotas?.koToday !== null && quotas?.koToday !== undefined) quotas.koToday++;
          await res.text().catch(() => '');
          if (cache) writeJson(file, { endpoint, params: keyParams, status: 404, fetchedAt: new Date(now()).toISOString(), body: null });
          return null;
        }
        if (!res.ok) await fail(endpoint, url, res);
        // Les identifiants sont effacés AVANT tout : ni en mémoire au-delà d'ici, ni sur le disque
        const text = mask(await res.text());
        let body;
        try {
          body = JSON.parse(text);
        } catch {
          stats.failed++;
          // Refus de CETTE requête en texte brut, avec un statut 200 (ex. recherche « X2 » trop courte) :
          // comme un 400, le client continue (sinon la requête suivante arrêterait tout l'import)
          if (/informations obligatoires manquantes/i.test(text)) {
            throw new ScreenScraperError(`ScreenScraper : requête refusée pour ${mask(url)} — « ${text.slice(0, 200).trim()} »`, { status: 400, endpoint });
          }
          // Panne passagère du serveur, renvoyée en page d'erreur PHP avec un statut 200
          // (ex. « Fatal error: Uncaught RedisException: Connection timed out ») : comme un 5xx
          if (/Fatal error|Exception/i.test(text) && attempt < retries) {
            log(`  ScreenScraper : erreur du serveur (page PHP), nouvel essai dans ${retryWaitMs / 1000} s`);
            await sleep(retryWaitMs);
            continue;
          }
          stopped = 'réponse illisible';
          throw new ScreenScraperError(`ScreenScraper : réponse illisible (pas du JSON) pour ${mask(url)} — « ${text.slice(0, 200).trim()} »`, { status: res.status, endpoint, stop: true });
        }
        const fresh = readQuotas(body?.response?.ssuser);
        if (fresh && quotas) quotas = { ...quotas, ...Object.fromEntries(Object.entries(fresh).filter(([, v]) => v !== null)) };
        if (cache) writeJson(file, { endpoint, params: keyParams, status: res.status, fetchedAt: new Date(now()).toISOString(), body });
        return body;
      }
    });
  }

  // Un média (image, PDF) : fichier en cache, ou null si ScreenScraper n'en a pas (NOMEDIA)
  function media(endpoint, params) {
    return serial(async () => {
      const { hash, params: keyParams } = cacheKey(endpoint, params);
      const base = join(cacheDir, 'media', endpoint.replace(/\.php$/, ''), hash);
      if (existsSync(`${base}.json`)) {
        stats.cache++;
        const meta = JSON.parse(readFileSync(`${base}.json`, 'utf8'));
        return meta.file ? { ...meta, path: join(dirname(base), meta.file) } : null;
      }
      if (dryRun) {
        if (stopped) throw new ScreenScraperError(`ScreenScraper arrêté : ${stopped}`, { endpoint, stop: true });
        stats.dry++;
        stats.byEndpoint[endpoint] = (stats.byEndpoint[endpoint] ?? 0) + 1;
        return undefined;
      }
      const url = buildUrl(endpoint, params, { json: false });
      const res = await send(endpoint, url);
      if (res.status === 404) {
        stats.notFound++;
        await res.arrayBuffer().catch(() => null);
        writeJson(`${base}.json`, { endpoint, params: keyParams, file: null, reason: '404' });
        return null;
      }
      if (!res.ok) await fail(endpoint, url, res);
      const bytes = Buffer.from(await res.arrayBuffer());
      const type = sniff(bytes);
      if (!type) {
        const text = mask(bytes.subarray(0, 200).toString('utf8').trim());
        if (/^NOMEDIA/i.test(text)) {
          writeJson(`${base}.json`, { endpoint, params: keyParams, file: null, reason: 'NOMEDIA' });
          return null;
        }
        stats.failed++;
        throw new ScreenScraperError(`ScreenScraper : média inattendu pour ${mask(url)} — « ${text} »`, { status: res.status, endpoint });
      }
      const file = `${hash}.${type.ext}`;
      mkdirSync(dirname(base), { recursive: true });
      writeFileSync(join(dirname(base), file), bytes);
      const meta = { endpoint, params: keyParams, file, contentType: type.mime, bytes: bytes.length, fetchedAt: new Date(now()).toISOString() };
      writeJson(`${base}.json`, meta);
      return { ...meta, path: join(dirname(base), file) };
    });
  }

  return {
    get quotas() { return quotas && { ...quotas }; },
    get stopped() { return stopped; },
    get dryRun() { return dryRun; },
    intervalMs,
    stats: () => ({ ...stats, byEndpoint: { ...stats.byEndpoint } }),
    mask,

    // À appeler d'abord : lit les quotas (jamais mis en cache). À blanc : rien.
    async start() {
      if (dryRun) return null;
      const body = await request('ssuserInfos.php', {}, { cache: false });
      quotas = readQuotas(body?.response?.ssuser);
      if (!quotas) throw new ScreenScraperError('ScreenScraper : ssuserInfos sans quotas (response.ssuser absent).', { endpoint: 'ssuserInfos.php', stop: true });
      checkBudget('ssuserInfos.php');
      return { ...quotas };
    },

    request,
    systemsList: () => request('systemesListe.php').then((b) => b && b.response?.systemes),
    regionsList: () => request('regionsListe.php').then((b) => b && b.response?.regions),
    // Un jeu par empreinte, numéro de série, nom de fichier ou identifiant : jeu, null (non trouvé) ou undefined (à blanc)
    gameInfos: (params) => request('jeuInfos.php', params).then((b) => (b ? b.response?.jeu ?? null : b)),
    // Recherche par nom : 30 jeux au plus, classés par probabilité
    searchGames: (recherche, systemeid) => request('jeuRecherche.php', { recherche, systemeid })
      .then((b) => (b ? b.response?.jeux ?? [] : b)),
    // Un média de jeu, par exemple { systemeid: 57, jeuid: 1234, media: 'box-2D(eu)' }
    gameMedia: (params) => media('mediaJeu.php', params),
    gameManual: (params) => media('mediaManuelJeu.php', params),
    // Un média listé dans jeuInfos (URL aux identifiants effacés) : on refait la requête nous-mêmes
    mediaFromUrl(mediaUrl, extra = {}) {
      const u = new URL(String(mediaUrl).replace(/\\\//g, '/'));
      const endpoint = u.pathname.split('/').pop();
      if (!['mediaJeu.php', 'mediaManuelJeu.php'].includes(endpoint)) throw new Error(`URL de média non prise en charge : ${mask(mediaUrl)}`);
      const params = {};
      for (const k of ['systemeid', 'jeuid', 'media', 'num', 'version']) if (u.searchParams.get(k)) params[k] = u.searchParams.get(k);
      return media(endpoint, { ...params, ...extra });
    },
  };
}

// Type d'un fichier d'après ses premiers octets
function sniff(bytes) {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', mime: 'image/png' };
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return { ext: 'webp', mime: 'image/webp' };
  if (bytes.length >= 4 && bytes.subarray(0, 4).toString() === '%PDF') return { ext: 'pdf', mime: 'application/pdf' };
  if (bytes.length >= 12 && bytes.subarray(4, 8).toString() === 'ftyp') return { ext: 'mp4', mime: 'video/mp4' };
  return null;
}

// ---------------------------------------------------------------------
// Lecture d'un jeu (response.jeu ou un élément de response.jeux)
// ---------------------------------------------------------------------

const asArray = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);
const textOf = (v) => (v && typeof v === 'object' ? v.text ?? v.texte ?? null : v ?? null);

// Les champs utiles, sous une forme stable (la doc et les réponses varient un peu)
export function readGame(jeu) {
  if (!jeu) return null;
  const byKey = (list, key) => {
    const out = {};
    for (const e of asArray(list)) if (e?.[key] && e.text) out[e[key]] = e.text;
    return out;
  };
  return {
    id: jeu.id ? Number(jeu.id) : null,
    romid: jeu.romid ? Number(jeu.romid) : null,
    notGame: String(jeu.notgame) === 'true',
    names: byKey(jeu.noms, 'region'), // { ss: 'Nom', fr: 'Nom FR', us: … }
    system: jeu.systeme ? { id: Number(jeu.systeme.id), name: textOf(jeu.systeme) } : null,
    publisher: textOf(jeu.editeur),
    developer: textOf(jeu.developpeur),
    players: textOf(jeu.joueurs),
    rating: textOf(jeu.note),
    synopsis: byKey(jeu.synopsis, 'langue'), // { fr: '…', en: '…' }
    dates: byKey(jeu.dates, 'region'), // { eu: '1997-11-17', jp: '1997' }
    classifications: Object.fromEntries(asArray(jeu.classifications).filter((c) => c?.type).map((c) => [c.type, c.text])),
    genres: asArray(jeu.genres).map((g) => ({
      id: Number(g.id),
      main: String(g.principale) === '1',
      names: byKey(g.noms, 'langue'),
    })),
    medias: asArray(jeu.medias).filter((m) => m?.type && m.url).map((m) => ({
      type: m.type,
      region: m.region ?? null,
      support: m.support ?? m.num ?? null,
      format: m.format ?? null,
      size: m.size ? Number(m.size) : null,
      url: m.url,
    })),
    rom: jeu.rom ? { serial: jeu.rom.romserial ?? null, regions: textOf(jeu.rom.romregions), filename: jeu.rom.romfilename ?? null } : null,
  };
}
