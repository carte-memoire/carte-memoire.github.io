// Tests du client ScreenScraper, sans réseau : réponses simulées, horloge factice.
// Lancer : cd scripts && npm test   (ou : node --test scripts/lib/)

import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { QuotaError, ScreenScraperError, cacheKey, createClient, loadCredentials, maskSecrets, readGame } from './screenscraper.mjs';

const CREDS = { devid: 'mondevid', devpassword: 'S3cret&Dev"pw', softname: 'cartememoire', ssid: 'monpseudo', sspassword: 'UserPw#42' };
const SECRET_VALUES = [CREDS.devid, CREDS.devpassword, CREDS.ssid, CREDS.sspassword, encodeURIComponent(CREDS.devpassword), encodeURIComponent(CREDS.sspassword)];

const dirs = [];
const tempDir = () => { const d = mkdtempSync(join(tmpdir(), 'ss-test-')); dirs.push(d); return d; };
after(() => dirs.forEach((d) => rmSync(d, { recursive: true, force: true })));

const json = (status, body) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

const USER = (over = {}) => ({ header: { success: 'true' }, response: { ssuser: { id: CREDS.ssid, maxthreads: '1', maxrequestspermin: '30', maxrequestsperday: '20000', requeststoday: '10', requestskotoday: '0', maxrequestskoperday: '2000', ...over } } });
const JEU = {
  header: { success: 'true' },
  response: {
    ssuser: { id: CREDS.ssid, requeststoday: '11' },
    jeu: {
      id: '19066', romid: '1', notgame: 'false',
      noms: [{ region: 'ss', text: 'Final Fantasy VII' }, { region: 'fr', text: 'Final Fantasy VII' }],
      systeme: { id: '57', text: 'Playstation' },
      editeur: { id: '1', text: 'Sony Computer Entertainment' },
      developpeur: { id: '2', text: 'Square' },
      joueurs: { text: '1' },
      synopsis: [{ langue: 'fr', text: 'Cloud…' }, { langue: 'en', text: 'Cloud…' }],
      dates: [{ region: 'eu', text: '1997-11-17' }, { region: 'jp', text: '1997-01-31' }],
      genres: [{ id: '7', principale: '1', noms: [{ langue: 'fr', text: 'Jeux de rôles' }, { langue: 'en', text: 'Role Playing Game' }] }],
      medias: [
        { type: 'box-2D', region: 'fr', format: 'png', size: '1000', url: `https://neoclone.screenscraper.fr/api2/mediaJeu.php?devid=${CREDS.devid}&devpassword=${encodeURIComponent(CREDS.devpassword)}&softname=${CREDS.softname}&ssid=${CREDS.ssid}&sspassword=${encodeURIComponent(CREDS.sspassword)}&systemeid=57&jeuid=19066&media=box-2D(fr)` },
        { type: 'box-2D-back', region: 'fr', format: 'png', url: 'https://neoclone.screenscraper.fr/api2/mediaJeu.php?systemeid=57&jeuid=19066&media=box-2D-back(fr)' },
      ],
    },
  },
};

// Faux réseau : une file de réponses, l'historique des URL, une horloge qui avance avec sleep()
function fakeNet(responses) {
  const calls = [];
  const clock = { t: 1_000_000, waits: [] };
  let inFlight = 0;
  let maxInFlight = 0;
  const fetch = async (url) => {
    inFlight++;
    maxInFlight = Math.max(maxInFlight, inFlight);
    calls.push({ url: String(url), at: clock.t });
    await new Promise((r) => setImmediate(r)); // laisse les autres appels tenter leur chance
    inFlight--;
    const next = responses.shift();
    if (!next) throw new Error('réponse simulée manquante');
    return typeof next === 'function' ? next(url) : next;
  };
  return {
    calls, clock, maxInFlight: () => maxInFlight,
    options: {
      fetch,
      now: () => clock.t,
      sleep: async (ms) => { clock.waits.push(ms); clock.t += ms; },
      log: () => {},
      retryWaitMs: 5,
    },
  };
}

const assertNoSecret = (text, label) => {
  for (const s of SECRET_VALUES) assert.ok(!String(text).includes(s), `${label} contient un identifiant en clair`);
};
const allFiles = (dir) => readdirSync(dir, { recursive: true }).map((f) => join(dir, String(f))).filter((f) => statSync(f).isFile());

describe('identifiants', () => {
  test('lit le fichier, ignore les commentaires et les guillemets', () => {
    const file = join(tempDir(), '.env.screenscraper');
    writeFileSync(file, '# commentaire\nSS_DEVID=abc\r\nSS_DEVPASSWORD="p=w"\nSS_SOFTNAME=cm\nSS_SSID=\nSS_SSPASSWORD=\n');
    assert.deepEqual(loadCredentials(file), { devid: 'abc', devpassword: 'p=w', softname: 'cm' });
  });

  test('fichier absent ou incomplet : message clair, sans aucune valeur', () => {
    assert.throws(() => loadCredentials(join(tempDir(), 'absent')), /\.env\.screenscraper absent/);
    const file = join(tempDir(), '.env.screenscraper');
    writeFileSync(file, 'SS_DEVID=valeur-secrete\nSS_SOFTNAME=cm\n');
    assert.throws(() => loadCredentials(file), (err) => /SS_DEVPASSWORD/.test(err.message) && !err.message.includes('valeur-secrete'));
  });

  test('ssid sans mot de passe, et compte « jelos » : refusés', () => {
    const file = join(tempDir(), '.env.screenscraper');
    writeFileSync(file, 'SS_DEVID=a\nSS_DEVPASSWORD=b\nSS_SOFTNAME=c\nSS_SSID=moi\n');
    assert.throws(() => loadCredentials(file), /vont ensemble/);
    writeFileSync(file, 'SS_DEVID=a\nSS_DEVPASSWORD=b\nSS_SOFTNAME=c\nSS_SSID=JELOS\nSS_SSPASSWORD=x\n');
    assert.throws(() => loadCredentials(file), /jelos/);
  });

  test('maskSecrets efface les paramètres d\'URL et les valeurs en clair', () => {
    const url = `https://api.screenscraper.fr/api2/jeuInfos.php?devid=${CREDS.devid}&devpassword=${encodeURIComponent(CREDS.devpassword)}&softname=cm&ssid=${CREDS.ssid}&sspassword=${CREDS.sspassword}&systemeid=57`;
    const masked = maskSecrets(`${url} et aussi ${CREDS.sspassword} en clair`, CREDS);
    assertNoSecret(masked, 'le texte masqué');
    assert.match(masked, /devpassword=\*\*\*/);
    assert.match(masked, /systemeid=57/);
  });
});

describe('client', () => {
  test('ssuserInfos d\'abord : quotas lus, jamais mis en cache', async () => {
    const net = fakeNet([json(200, USER())]);
    const cacheDir = tempDir();
    const client = createClient({ credentials: CREDS, cacheDir, ...net.options });
    const quotas = await client.start();
    assert.equal(net.calls.length, 1);
    assert.match(net.calls[0].url, /\/api2\/ssuserInfos\.php\?/);
    assert.match(net.calls[0].url, /output=json/);
    assert.deepEqual(
      { maxThreads: quotas.maxThreads, perMinute: quotas.perMinute, perDay: quotas.perDay, today: quotas.today },
      { maxThreads: 1, perMinute: 30, perDay: 20000, today: 10 },
    );
    assert.equal(allFiles(cacheDir).length, 0);
    assert.equal(client.intervalMs(), 2000); // 30 par minute → 2 s
  });

  test('« maxrequestsperdmin » (orthographe de la doc) est aussi compris', async () => {
    const net = fakeNet([json(200, USER({ maxrequestspermin: undefined, maxrequestsperdmin: '20' }))]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    assert.equal((await client.start()).perMinute, 20);
  });

  test('une requête à la fois, espacées selon le débit par minute', async () => {
    const net = fakeNet([json(200, USER()), json(200, JEU), json(200, JEU), json(200, JEU)]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    // Trois demandes lancées en même temps
    await Promise.all(['A', 'B', 'C'].map((s) => client.gameInfos({ systemeid: 57, serialnum: s })));
    assert.equal(net.maxInFlight(), 1);
    const gaps = net.calls.slice(1).map((c, i) => c.at - net.calls[i].at);
    assert.ok(gaps.every((g) => g >= 2000), `écarts trop courts : ${gaps}`);
  });

  test('cache : la même demande n\'est jamais refaite, et le disque ne garde aucun identifiant', async () => {
    const net = fakeNet([json(200, USER()), json(200, JEU)]);
    const cacheDir = tempDir();
    const client = createClient({ credentials: CREDS, cacheDir, ...net.options });
    await client.start();
    const a = await client.gameInfos({ systemeid: 57, serialnum: 'SCES-00868' });
    const b = await client.gameInfos({ serialnum: 'SCES-00868', systemeid: '57' }); // même demande, autre ordre
    assert.equal(net.calls.length, 2);
    assert.deepEqual(a, b);
    assert.equal(client.stats().cache, 1);
    for (const f of allFiles(cacheDir)) assertNoSecret(readFileSync(f, 'utf8'), f);
    assertNoSecret(JSON.stringify(a), 'la réponse rendue');
    // Un nouveau client relit le cache sans réseau
    const offline = createClient({ credentials: CREDS, cacheDir, ...fakeNet([]).options });
    assert.equal((await offline.gameInfos({ systemeid: 57, serialnum: 'SCES-00868' })).id, '19066');
  });

  test('404 : « non trouvé » (null), mis en cache aussi', async () => {
    const net = fakeNet([json(200, USER()), new Response('Erreur : Jeu non trouvée !', { status: 404 })]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    assert.equal(await client.gameInfos({ systemeid: 57, romnom: 'Inconnu.bin' }), null);
    assert.equal(await client.gameInfos({ systemeid: 57, romnom: 'Inconnu.bin' }), null);
    assert.equal(net.calls.length, 2);
    assert.equal(client.stats().notFound, 1);
  });

  for (const status of [429, 430, 431]) {
    test(`${status} : arrêt net, plus aucune requête`, async () => {
      const net = fakeNet([json(200, USER()), new Response('Quota dépassé', { status }), json(200, JEU)]);
      const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
      await client.start();
      await assert.rejects(client.gameInfos({ systemeid: 57, serialnum: 'X' }), (err) => err instanceof QuotaError && err.status === status && err.stop);
      await assert.rejects(client.gameInfos({ systemeid: 57, serialnum: 'Y' }), /arrêté/);
      assert.equal(net.calls.length, 2);
    });
  }

  test('403 : arrêt propre, message sans mot de passe', async () => {
    const net = fakeNet([new Response(`Erreur de login : Vérifier vos identifiants développeur ! ${CREDS.devpassword}`, { status: 403 })]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await assert.rejects(client.start(), (err) => {
      assertNoSecret(err.message, 'le message d\'erreur');
      return err instanceof ScreenScraperError && !(err instanceof QuotaError) && err.status === 403 && err.stop;
    });
    await assert.rejects(client.gameInfos({ systemeid: 57, serialnum: 'X' }), /arrêté/);
    assert.equal(net.calls.length, 1);
  });

  test('400 : erreur de cette requête seulement, le client continue', async () => {
    const net = fakeNet([json(200, USER()), new Response('Champ obligatoire manquant', { status: 400 }), json(200, JEU)]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    await assert.rejects(client.gameInfos({ systemeid: 57, serialnum: 'X' }), (err) => err.status === 400 && !err.stop);
    assert.equal((await client.gameInfos({ systemeid: 57, romnom: 'FF7.bin' })).id, '19066');
  });

  test('« informations obligatoires manquantes » en texte (statut 200) : refus de cette requête, le client continue', async () => {
    const net = fakeNet([json(200, USER()), new Response('Erreur : informations obligatoires manquantes ! ', { status: 200 }), json(200, JEU)]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    await assert.rejects(client.searchGames('Q*', 57), (err) => err.status === 400 && !err.stop && /informations obligatoires manquantes/.test(err.message));
    assert.equal(client.stopped, null);
    assert.equal((await client.gameInfos({ systemeid: 57, romnom: 'FF7.bin' })).id, '19066');
  });

  test('réponse illisible (pas du JSON) : arrêt propre', async () => {
    const net = fakeNet([json(200, USER()), new Response('<html>Serveur en maintenance</html>', { status: 200 })]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    await assert.rejects(client.gameInfos({ systemeid: 57, serialnum: 'X' }), (err) => err.stop && /illisible/.test(err.message));
    await assert.rejects(client.gameInfos({ systemeid: 57, romnom: 'FF7.bin' }), /arrêté : réponse illisible/);
    assert.equal(net.calls.length, 2);
  });

  test('page d\'erreur PHP (statut 200, « Fatal error ») : nouvel essai, comme un 5xx', async () => {
    const php = () => new Response('<br />\n<b>Fatal error</b>:  Uncaught RedisException: Connection timed out in /var/www/x.php:112', { status: 200 });
    const net = fakeNet([json(200, USER()), php(), json(200, JEU)]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    assert.equal((await client.gameInfos({ systemeid: 57, serialnum: 'X' })).id, '19066');
    assert.equal(client.stopped, null);
    const down = fakeNet([json(200, USER()), php(), php(), php(), php(), php()]);
    const client2 = createClient({ credentials: CREDS, cacheDir: tempDir(), ...down.options });
    await client2.start();
    await assert.rejects(client2.gameInfos({ systemeid: 57, serialnum: 'X' }), (err) => err.stop && /illisible/.test(err.message));
  });

  test('erreur du serveur : nouveaux essais, puis arrêt', async () => {
    const net = fakeNet([json(200, USER()), new Response('', { status: 503 }), json(200, JEU)]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), ...net.options });
    await client.start();
    assert.equal((await client.gameInfos({ systemeid: 57, serialnum: 'X' })).id, '19066');
    const down = fakeNet([json(200, USER()), new Response('', { status: 502 }), new Response('', { status: 502 }), new Response('', { status: 502 })]);
    const client2 = createClient({ credentials: CREDS, cacheDir: tempDir(), ...down.options });
    await client2.start();
    await assert.rejects(client2.gameInfos({ systemeid: 57, serialnum: 'X' }), (err) => err.status === 502 && err.stop);
  });

  test('quota du jour presque atteint : arrêt avant de le dépasser', async () => {
    // Limite : 20 000 - 100 de marge = 19 900. Réponses sans compteur : le client compte lui-même.
    const plain = () => json(200, { response: { jeu: { id: '1' } } });
    const net = fakeNet([json(200, USER({ requeststoday: '19898' })), plain(), plain(), plain()]);
    const client = createClient({ credentials: CREDS, cacheDir: tempDir(), dailyMargin: 100, ...net.options });
    await client.start();
    await client.gameInfos({ systemeid: 57, serialnum: 'A' }); // 19 899
    await client.gameInfos({ systemeid: 57, serialnum: 'B' }); // 19 900
    await assert.rejects(client.gameInfos({ systemeid: 57, serialnum: 'C' }), QuotaError);
    assert.equal(net.calls.length, 3);
    // Déjà au plafond dès ssuserInfos : refus tout de suite
    const full = fakeNet([json(200, USER({ requeststoday: '19950' }))]);
    await assert.rejects(createClient({ credentials: CREDS, cacheDir: tempDir(), ...full.options }).start(), QuotaError);
  });

  test('à blanc : compte les requêtes sans en faire, le cache sert quand même', async () => {
    const cacheDir = tempDir();
    const online = fakeNet([json(200, USER()), json(200, JEU)]);
    const c1 = createClient({ credentials: CREDS, cacheDir, ...online.options });
    await c1.start();
    await c1.gameInfos({ systemeid: 57, serialnum: 'SCES-00868' });

    const net = fakeNet([]);
    const dry = createClient({ dryRun: true, cacheDir, ...net.options }); // pas besoin d'identifiants
    assert.equal(await dry.start(), null);
    assert.equal((await dry.gameInfos({ systemeid: 57, serialnum: 'SCES-00868' })).id, '19066');
    assert.equal(await dry.gameInfos({ systemeid: 57, serialnum: 'SLUS-00001' }), undefined);
    assert.equal(await dry.gameMedia({ systemeid: 57, jeuid: 1, media: 'box-2D(eu)' }), undefined);
    assert.equal(net.calls.length, 0);
    assert.deepEqual({ dry: dry.stats().dry, cache: dry.stats().cache, network: dry.stats().network }, { dry: 2, cache: 1, network: 0 });
  });

  test('médias : image en cache, NOMEDIA → null, URL de jeuInfos réutilisée sans ses identifiants', async () => {
    const net = fakeNet([json(200, USER()), json(200, JEU), new Response(PNG, { status: 200, headers: { 'content-type': 'image/png' } }), new Response('NOMEDIA', { status: 200 })]);
    const cacheDir = tempDir();
    const client = createClient({ credentials: CREDS, cacheDir, ...net.options });
    await client.start();
    const game = readGame(await client.gameInfos({ systemeid: 57, serialnum: 'SCES-00868' }));
    const front = game.medias.find((m) => m.type === 'box-2D');
    assertNoSecret(front.url, 'l\'URL du média');
    const file = await client.mediaFromUrl(front.url);
    assert.equal(file.contentType, 'image/png');
    assert.deepEqual(readFileSync(file.path), PNG);
    // L'URL réellement appelée porte les identifiants du fichier, et les bons paramètres
    const called = new URL(net.calls[2].url);
    assert.equal(called.searchParams.get('devpassword'), CREDS.devpassword);
    assert.equal(called.searchParams.get('media'), 'box-2D(fr)');
    assert.equal(called.searchParams.get('jeuid'), '19066');
    assert.equal(called.searchParams.get('output'), null);
    // Deuxième demande : depuis le cache
    assert.equal((await client.mediaFromUrl(front.url)).path, file.path);
    assert.equal(await client.gameMedia({ systemeid: 57, jeuid: 19066, media: 'support-2D(fr)' }), null);
    assert.equal(await client.gameMedia({ systemeid: 57, jeuid: 19066, media: 'support-2D(fr)' }), null);
    assert.equal(net.calls.length, 4);
    for (const f of allFiles(cacheDir).filter((f) => f.endsWith('.json'))) assertNoSecret(readFileSync(f, 'utf8'), f);
  });

  test('cacheKey ignore les identifiants et l\'ordre des paramètres', () => {
    const a = cacheKey('jeuInfos.php', { devid: 'x', devpassword: 'y', systemeid: 57, serialnum: 'S' });
    const b = cacheKey('jeuInfos.php', { serialnum: 'S', systemeid: '57', output: 'json' });
    assert.equal(a.hash, b.hash);
    assert.deepEqual(a.params, { serialnum: 'S', systemeid: '57' });
  });
});

describe('readGame', () => {
  test('noms, dates, résumés, genres et médias sous une forme stable', () => {
    const g = readGame(JEU.response.jeu);
    assert.equal(g.id, 19066);
    assert.deepEqual(g.names, { ss: 'Final Fantasy VII', fr: 'Final Fantasy VII' });
    assert.deepEqual(g.dates, { eu: '1997-11-17', jp: '1997-01-31' });
    assert.equal(g.publisher, 'Sony Computer Entertainment');
    assert.equal(g.developer, 'Square');
    assert.equal(g.players, '1');
    assert.equal(g.genres[0].names.fr, 'Jeux de rôles');
    assert.deepEqual(g.medias.map((m) => `${m.type}(${m.region})`), ['box-2D(fr)', 'box-2D-back(fr)']);
  });
});
