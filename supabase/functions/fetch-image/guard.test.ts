// Tests du relais « image d'un site » : deno test supabase/functions/fetch-image
import { allowedOrigin, checkUrl, isPublicAddress, sniffImage } from './guard.ts';
import { handle, MAX_BYTES, type Deps } from './handler.ts';

// (Sans bibliothèque à télécharger : deux vérifications suffisent)
function assert(ok: unknown, message = 'attendu vrai'): asserts ok {
  if (!ok) throw new Error(message);
}
function assertEquals(actual: unknown, expected: unknown, message = '') {
  const a = actual instanceof Uint8Array ? [...actual] : actual;
  const e = expected instanceof Uint8Array ? [...expected] : expected;
  if (JSON.stringify(a) !== JSON.stringify(e)) throw new Error(`${message} obtenu ${JSON.stringify(a)}, attendu ${JSON.stringify(e)}`);
}

Deno.test('appel depuis le site seulement', () => {
  assert(allowedOrigin('https://carte-memoire.app'));
  assert(allowedOrigin('http://localhost:5173'));
  assert(allowedOrigin('http://127.0.0.1:5180'));
  assert(!allowedOrigin('https://carte-memoire.app.evil.com'));
  assert(!allowedOrigin('https://example.com'));
  assert(!allowedOrigin('http://carte-memoire.app'));
  assert(!allowedOrigin(null));
});

Deno.test('adresses refusées : réseau interne, identifiants, ports, autres protocoles', () => {
  for (const url of [
    'http://localhost/a.jpg', 'http://127.0.0.1/a.jpg', 'http://2130706433/a.jpg', 'http://0x7f.1/a.jpg',
    'http://10.1.2.3/a.jpg', 'http://172.20.0.1/a.jpg', 'http://192.168.1.1/a.jpg', 'http://169.254.169.254/latest/meta-data/',
    'http://100.64.0.1/a.jpg', 'http://0.0.0.0/a.jpg', 'http://[::1]/a.jpg', 'http://[fd00::1]/a.jpg', 'http://[fe80::1]/a.jpg',
    'http://[::ffff:127.0.0.1]/a.jpg', 'http://[::ffff:a9fe:a9fe]/a.jpg', 'http://[64:ff9b::a00:1]/a.jpg',
    'http://intranet/a.jpg', 'http://nas.local/a.jpg', 'http://db.internal/a.jpg', 'http://x.localhost/a.jpg',
    'https://user:pass@example.com/a.jpg', 'https://example.com:8080/a.jpg', 'ftp://example.com/a.jpg',
    'file:///etc/passwd', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'pas une adresse',
  ]) assertEquals(checkUrl(url), null, url);
});

Deno.test('adresses acceptées : sites publics', () => {
  for (const url of ['https://upload.wikimedia.org/a.jpg', 'http://example.com/a.png', 'https://8.8.8.8/a.jpg', 'https://[2606:4700::1111]/a.jpg', 'https://example.com:443/a.jpg']) {
    assert(checkUrl(url), url);
  }
  assert(isPublicAddress('93.184.216.34'));
  assert(!isPublicAddress('172.31.255.255'));
  assert(isPublicAddress('172.32.0.1'));
  assert(!isPublicAddress('::'));
  assert(!isPublicAddress('pas:une:adresse:zz'));
});

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16]);
const bytes = (s: string) => new TextEncoder().encode(s);

Deno.test('le format réel, lu dans les octets', () => {
  assertEquals(sniffImage(PNG), 'image/png');
  assertEquals(sniffImage(JPEG), 'image/jpeg');
  assertEquals(sniffImage(bytes('GIF89a......')), 'image/gif');
  assertEquals(sniffImage(bytes('RIFF\0\0\0\0WEBPVP8 ')), 'image/webp');
  assertEquals(sniffImage(bytes('\0\0\0\x1cftypavif')), 'image/avif');
  assertEquals(sniffImage(bytes('  <!doctype html><html>')), 'page');
  assertEquals(sniffImage(bytes('<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg">')), null);
  assertEquals(sniffImage(bytes('{"error": true}')), null);
});

// Le relais, avec un faux réseau : chaque adresse → une réponse
function deps(routes: Record<string, () => Response>, dns: Record<string, string[]> = {}): Deps {
  return {
    verifyUser: (authorization) => Promise.resolve(authorization === 'Bearer bon' ? 'membre-1' : null),
    resolve: (host) => Promise.resolve(dns[host] ?? ['93.184.216.34']),
    fetch: ((input: URL | string) => {
      const route = routes[String(input)];
      return Promise.resolve(route ? route() : new Response('introuvable', { status: 404 }));
    }) as typeof fetch,
  };
}
const call = (url: string, d: Deps, headers: Record<string, string> = {}) => handle(new Request('https://relais.test/fetch-image', {
  method: 'POST',
  headers: { origin: 'https://carte-memoire.app', authorization: 'Bearer bon', 'content-type': 'application/json', ...headers },
  body: JSON.stringify({ url }),
}), d);
const errorOf = async (r: Response) => (await r.json()).error;

Deno.test('une image : renvoyée avec son vrai format, lisible par le site', async () => {
  const r = await call('https://img.example.com/boite.png', deps({ 'https://img.example.com/boite.png': () => new Response(PNG, { headers: { 'content-type': 'application/octet-stream' } }) }));
  assertEquals(r.status, 200);
  assertEquals(r.headers.get('content-type'), 'image/png');
  assertEquals(r.headers.get('access-control-allow-origin'), 'https://carte-memoire.app');
  assertEquals(new Uint8Array(await r.arrayBuffer()), PNG);
});

Deno.test('sans être connecté : refusé', async () => {
  const r = await call('https://img.example.com/boite.png', deps({}), { authorization: 'Bearer faux' });
  assertEquals(r.status, 401);
  assertEquals(await errorOf(r), 'auth');
});

Deno.test('depuis une autre page que le site : refusé, sans en-têtes CORS', async () => {
  const r = await call('https://img.example.com/boite.png', deps({}), { origin: 'https://ailleurs.example' });
  assertEquals(r.status, 403);
  assertEquals(r.headers.get('access-control-allow-origin'), null);
  await r.body?.cancel();
});

Deno.test('préparation CORS du navigateur', async () => {
  const r = await handle(new Request('https://relais.test/fetch-image', { method: 'OPTIONS', headers: { origin: 'http://localhost:5173' } }), deps({}));
  assertEquals(r.status, 204);
  assertEquals(r.headers.get('access-control-allow-origin'), 'http://localhost:5173');
});

Deno.test('un nom de site qui pointe vers le réseau interne : refusé', async () => {
  const r = await call('https://piege.example.com/a.png', deps({ 'https://piege.example.com/a.png': () => new Response(PNG) }, { 'piege.example.com': ['93.184.216.34', '10.0.0.5'] }));
  assertEquals(await errorOf(r), 'blocked');
});

Deno.test('une redirection vers le réseau interne : refusée', async () => {
  const r = await call('https://img.example.com/a.png', deps({
    'https://img.example.com/a.png': () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
  }));
  assertEquals(await errorOf(r), 'blocked');
});

Deno.test('une redirection vers un autre site public : suivie', async () => {
  const r = await call('https://img.example.com/a.png', deps({
    'https://img.example.com/a.png': () => new Response(null, { status: 301, headers: { location: '/b.jpg' } }),
    'https://img.example.com/b.jpg': () => new Response(JPEG),
  }));
  assertEquals(r.headers.get('content-type'), 'image/jpeg');
  await r.body?.cancel();
});

Deno.test('trop de redirections : abandon', async () => {
  const r = await call('https://img.example.com/0', deps(Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [`https://img.example.com/${i}`, () => new Response(null, { status: 302, headers: { location: `/${i + 1}` } })]))));
  assertEquals(await errorOf(r), 'unreachable');
});

Deno.test('l’adresse d’une page au lieu de celle de l’image', async () => {
  const r = await call('https://shop.example.com/jeu', deps({ 'https://shop.example.com/jeu': () => new Response('<!DOCTYPE html><html>…', { headers: { 'content-type': 'text/html' } }) }));
  assertEquals(r.status, 415);
  assertEquals(await errorOf(r), 'page');
});

Deno.test('trop lourde (annoncée, ou en lisant)', async () => {
  const annonce = await call('https://img.example.com/lourd.jpg', deps({ 'https://img.example.com/lourd.jpg': () => new Response(JPEG, { headers: { 'content-length': String(MAX_BYTES + 1) } }) }));
  assertEquals(await errorOf(annonce), 'size');
  const grosse = new Uint8Array(MAX_BYTES + 10);
  grosse.set(JPEG);
  const lue = await call('https://img.example.com/lourd2.jpg', deps({ 'https://img.example.com/lourd2.jpg': () => new Response(grosse) }));
  assertEquals(await errorOf(lue), 'size');
});

Deno.test('le site répond par une erreur', async () => {
  const r = await call('https://img.example.com/absente.jpg', deps({}));
  assertEquals(r.status, 502);
  assertEquals(await r.json(), { error: 'status', status: 404 });
});

Deno.test('adresse refusée avant toute connexion', async () => {
  let fetched = false;
  const d = deps({});
  d.fetch = (() => { fetched = true; return Promise.resolve(new Response(PNG)); }) as typeof fetch;
  assertEquals(await errorOf(await call('http://127.0.0.1/a.png', d)), 'url');
  assert(!fetched);
});

Deno.test('20 images par minute et par membre', async () => {
  const d = deps({ 'https://img.example.com/x.png': () => new Response(PNG) });
  const d2: Deps = { ...d, verifyUser: () => Promise.resolve('membre-presse') };
  for (let i = 0; i < 20; i++) await (await call('https://img.example.com/x.png', d2)).body?.cancel();
  assertEquals(await errorOf(await call('https://img.example.com/x.png', d2)), 'busy');
});
