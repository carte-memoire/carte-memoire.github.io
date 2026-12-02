// =====================================================================
// Cloudflare R2 : stockage des images (API compatible S3, signée avec aws4fetch)
//
// Pour les scripts de scripts/ SEULEMENT. Clés lues dans .env.r2 (rempli par
// l'utilisateur, ignoré par git) : jamais affichées, journalisées ni passées en
// ligne de commande ; toute URL ou erreur écrite quelque part passe par maskR2().
//
// Envoi : https://<compte>.r2.cloudflarestorage.com/<seau>/<clé> (signé)
// Lecture publique : R2_PUBLIC_URL/<clé> (r2.dev pour les essais, plus tard un
// sous-domaine à nous)
// =====================================================================

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AwsClient } from 'aws4fetch';

export const ROOT = join(import.meta.dirname, '..', '..');
export const R2_FILE = join(ROOT, '.env.r2');

const KEYS = {
  R2_ACCOUNT_ID: 'accountId',
  R2_ACCESS_KEY_ID: 'accessKeyId',
  R2_SECRET_ACCESS_KEY: 'secretAccessKey',
  R2_BUCKET: 'bucket',
  R2_PUBLIC_URL: 'publicUrl',
};

export class R2Error extends Error {
  constructor(message, status = null) {
    super(message);
    this.name = 'R2Error';
    this.status = status;
  }
}

// Lit .env.r2. Les messages d'erreur ne citent que les NOMS des clés.
export function loadR2Config(file = R2_FILE) {
  if (!existsSync(file)) throw new Error('Fichier .env.r2 absent : copier .env.r2.example en .env.r2 et le remplir soi-même.');
  const values = {};
  for (const raw of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    const key = line.slice(0, line.indexOf('=')).trim();
    let value = line.slice(line.indexOf('=') + 1).trim();
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (key in KEYS && value) values[KEYS[key]] = value;
  }
  const missing = Object.entries(KEYS).filter(([, k]) => !values[k]).map(([name]) => name);
  if (missing.length) throw new Error(`.env.r2 incomplet : ${missing.join(', ')} manquant(s).`);
  if (!/^[0-9a-f]{32}$/i.test(values.accountId)) throw new Error('.env.r2 : R2_ACCOUNT_ID ne ressemble pas à un identifiant de compte (32 caractères hexadécimaux).');
  if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(values.bucket)) throw new Error('.env.r2 : R2_BUCKET n\'est pas un nom de seau valide.');
  if (!/^https:\/\/[^/\s]+(\/[^\s]*)?$/.test(values.publicUrl)) throw new Error('.env.r2 : R2_PUBLIC_URL doit être une adresse https://….');
  values.publicUrl = values.publicUrl.replace(/\/+$/, '');
  return values;
}

// Efface les clés d'un texte (et la signature d'une URL présignée)
export function maskR2(text, config = {}) {
  let out = String(text).replace(/((?:X-Amz-Credential|X-Amz-Signature|Signature|Credential)=)[^&\s",]*/gi, '$1***');
  for (const v of [config.secretAccessKey, config.accessKeyId, config.accountId]) {
    if (typeof v === 'string' && v.length >= 8) out = out.split(v).join('***');
  }
  return out;
}

// « releases/12/front.webp » → chaque morceau encodé, les « / » gardés
export const encodeKey = (key) => {
  if (!key || key.startsWith('/') || key.includes('..') || key.includes('\\')) throw new Error(`Clé R2 invalide : ${key}`);
  return key.split('/').map(encodeURIComponent).join('/');
};

export function createR2({ config, fetch = globalThis.fetch } = {}) {
  if (!config) throw new Error('Client R2 : configuration manquante (loadR2Config()).');
  const aws = new AwsClient({ accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey, service: 's3', region: 'auto' });
  const base = `https://${config.accountId}.r2.cloudflarestorage.com/${config.bucket}`;
  const mask = (t) => maskR2(t, config);

  async function call(method, key, init = {}, ok = []) {
    const url = `${base}/${encodeKey(key)}`;
    const req = await aws.sign(url, { method, ...init });
    let res;
    try {
      res = await fetch(req);
    } catch (err) {
      throw new R2Error(`R2 : réseau indisponible (${method} ${key} : ${mask(err.message)})`);
    }
    if (!res.ok && !ok.includes(res.status)) {
      const body = mask((await res.text().catch(() => '')).slice(0, 300).trim());
      throw new R2Error(`R2 : ${method} ${key} → ${res.status}${body ? ` — ${body}` : ''}`, res.status);
    }
    return res;
  }

  return {
    mask,
    publicUrl: (key) => `${config.publicUrl}/${encodeKey(key)}`,
    // Envoie un fichier ; cacheControl : les images ne changent jamais sous le même nom
    async put(key, body, { contentType, cacheControl = 'public, max-age=31536000, immutable' } = {}) {
      if (!contentType) throw new Error('R2 : contentType obligatoire');
      await call('PUT', key, { body, headers: { 'Content-Type': contentType, 'Cache-Control': cacheControl } });
    },
    // Présent ? → { size, contentType } ou null
    async head(key) {
      const res = await call('HEAD', key, {}, [404]);
      if (res.status === 404) return null;
      return { size: Number(res.headers.get('content-length')), contentType: res.headers.get('content-type') };
    },
    async get(key) {
      const res = await call('GET', key, {}, [404]);
      if (res.status === 404) return null;
      return Buffer.from(await res.arrayBuffer());
    },
    async delete(key) {
      await call('DELETE', key, {}, [404]);
    },
  };
}
