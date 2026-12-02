// Tests du client R2, sans réseau : requêtes interceptées.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { R2Error, createR2, encodeKey, loadR2Config, maskR2 } from './r2.mjs';

const CONFIG = {
  accountId: '0123456789abcdef0123456789abcdef',
  accessKeyId: 'AKIDexempleexemple01',
  secretAccessKey: 'secretSECRETsecretSECRETsecretSECRET01',
  bucket: 'carte-memoire-images',
  publicUrl: 'https://pub-exemple.r2.dev',
};
const SECRETS = [CONFIG.accessKeyId, CONFIG.secretAccessKey];

const dir = mkdtempSync(join(tmpdir(), 'r2-test-'));
after(() => rmSync(dir, { recursive: true, force: true }));

function fakeFetch(responses) {
  const calls = [];
  return {
    calls,
    fetch: async (req) => {
      calls.push({ method: req.method, url: req.url, headers: Object.fromEntries(req.headers), body: req.body ? Buffer.from(await req.arrayBuffer()) : null });
      return responses.shift() ?? new Response('', { status: 200 });
    },
  };
}

describe('configuration', () => {
  test('lit .env.r2 et retire la barre finale de l\'adresse publique', () => {
    const file = join(dir, 'ok');
    writeFileSync(file, `# r2\nR2_ACCOUNT_ID=${CONFIG.accountId}\nR2_ACCESS_KEY_ID=${CONFIG.accessKeyId}\r\nR2_SECRET_ACCESS_KEY="${CONFIG.secretAccessKey}"\nR2_BUCKET=${CONFIG.bucket}\nR2_PUBLIC_URL=${CONFIG.publicUrl}/\n`);
    assert.deepEqual(loadR2Config(file), CONFIG);
  });

  test('clé manquante ou invalide : message clair, sans aucune valeur', () => {
    assert.throws(() => loadR2Config(join(dir, 'absent')), /\.env\.r2 absent/);
    const file = join(dir, 'incomplet');
    writeFileSync(file, `R2_ACCOUNT_ID=${CONFIG.accountId}\nR2_SECRET_ACCESS_KEY=${CONFIG.secretAccessKey}\n`);
    assert.throws(() => loadR2Config(file), (err) => /R2_ACCESS_KEY_ID/.test(err.message) && SECRETS.every((s) => !err.message.includes(s)));
    writeFileSync(file, `R2_ACCOUNT_ID=pas-un-compte\nR2_ACCESS_KEY_ID=a\nR2_SECRET_ACCESS_KEY=b\nR2_BUCKET=x-y\nR2_PUBLIC_URL=https://a.r2.dev\n`);
    assert.throws(() => loadR2Config(file), /R2_ACCOUNT_ID/);
  });

  test('maskR2 efface les clés et les signatures', () => {
    const text = `https://x/?X-Amz-Credential=${CONFIG.accessKeyId}%2F20261202&X-Amz-Signature=abc123 et ${CONFIG.secretAccessKey}`;
    const masked = maskR2(text, CONFIG);
    for (const s of SECRETS) assert.ok(!masked.includes(s));
    assert.match(masked, /X-Amz-Signature=\*\*\*/);
  });

  test('encodeKey garde les « / » et refuse les chemins douteux', () => {
    assert.equal(encodeKey('releases/12/front 1.webp'), 'releases/12/front%201.webp');
    for (const bad of ['', '/abs', 'a/../b', 'a\\b']) assert.throws(() => encodeKey(bad));
  });
});

describe('requêtes', () => {
  test('put : requête signée vers le seau, type et cache fournis', async () => {
    const net = fakeFetch([new Response('', { status: 200 })]);
    const r2 = createR2({ config: CONFIG, fetch: net.fetch });
    await r2.put('essai/a.webp', Buffer.from('RIFF'), { contentType: 'image/webp' });
    const [c] = net.calls;
    assert.equal(c.method, 'PUT');
    assert.equal(c.url, `https://${CONFIG.accountId}.r2.cloudflarestorage.com/carte-memoire-images/essai/a.webp`);
    assert.equal(c.headers['content-type'], 'image/webp');
    assert.match(c.headers['cache-control'], /immutable/);
    assert.match(c.headers.authorization, /^AWS4-HMAC-SHA256 Credential=AKIDexempleexemple01\/\d{8}\/auto\/s3\/aws4_request/);
    assert.ok(!c.headers.authorization.includes(CONFIG.secretAccessKey));
    assert.deepEqual(c.body, Buffer.from('RIFF'));
    assert.equal(r2.publicUrl('essai/a.webp'), 'https://pub-exemple.r2.dev/essai/a.webp');
  });

  test('head / get : 404 → null', async () => {
    const net = fakeFetch([new Response(null, { status: 404 }), new Response(null, { status: 404 })]);
    const r2 = createR2({ config: CONFIG, fetch: net.fetch });
    assert.equal(await r2.head('x.webp'), null);
    assert.equal(await r2.get('x.webp'), null);
  });

  test('erreur : R2Error avec le code, sans aucune clé dans le message', async () => {
    const net = fakeFetch([new Response(`<Error><Code>AccessDenied</Code><Key>${CONFIG.accessKeyId}</Key></Error>`, { status: 403 })]);
    const r2 = createR2({ config: CONFIG, fetch: net.fetch });
    await assert.rejects(r2.put('a.webp', Buffer.from('x'), { contentType: 'image/webp' }), (err) => err instanceof R2Error && err.status === 403 && SECRETS.every((s) => !err.message.includes(s)));
  });
});
