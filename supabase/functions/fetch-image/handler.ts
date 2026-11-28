// Relais « image d'un site » : le site (CoverProposal, ReleaseEditor, CoverQueue) donne
// l'adresse d'une image trouvée ailleurs (collée, ou glissée depuis un autre onglet) ; le
// relais va la chercher et la renvoie telle quelle.
// Pourquoi un relais : la politique de sécurité du site (web/vite.config.ts) ne laisse la
// page se connecter qu'au site et à Supabase (protection contre le vol de session), et
// la plupart des sites n'autorisent pas une autre page à lire leurs images.
// Garde-fous : membre connecté seulement, appel depuis le site seulement (CORS), adresses
// publiques seulement (pas le réseau interne du serveur, y compris après une redirection),
// une vraie image (lue dans ses octets), 15 Mo et 15 secondes au plus, 20 images par
// minute et par membre. Rien n'est gardé : l'image repart au navigateur, qui la recadre et
// l'envoie ensuite comme une image choisie sur l'ordinateur.
import { allowedOrigin, checkUrl, isPublicAddress, sniffImage } from './guard.ts';

export const MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const MAX_REDIRECTS = 4;
const PER_MINUTE = 20;
const USER_AGENT = 'Mozilla/5.0 (compatible; CarteMemoire/1.0; +https://carte-memoire.app)';

// Réponses d'erreur : un code court, traduit par le site (web/src/lib/webImage.ts)
export type ErrorCode = 'origin' | 'auth' | 'url' | 'blocked' | 'unreachable' | 'status' | 'page' | 'type' | 'size' | 'busy' | 'method';

export interface Deps {
  // Le membre connecté (son identifiant), d'après le jeton de sa session ; null sinon
  verifyUser: (authorization: string, apikey: string | null) => Promise<string | null>;
  // Adresses IP d'un nom de site (pour refuser un nom qui pointe vers le réseau interne)
  resolve: (host: string) => Promise<string[]>;
  fetch: typeof fetch;
}

const recent = new Map<string, number[]>();

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get('origin');
  // Appel d'une autre page que le site : refusé (sans en-têtes CORS, le navigateur bloque)
  if (origin && !allowedOrigin(origin)) return json({ error: 'origin' }, 403, null);
  const cors = origin;
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders(cors) });
  if (req.method !== 'POST') return json({ error: 'method' }, 405, cors);

  const authorization = req.headers.get('authorization') ?? '';
  const user = authorization.startsWith('Bearer ') ? await deps.verifyUser(authorization, req.headers.get('apikey')) : null;
  if (!user) return json({ error: 'auth' }, 401, cors);

  const now = Date.now();
  const times = (recent.get(user) ?? []).filter((t) => now - t < 60_000);
  if (times.length >= PER_MINUTE) return json({ error: 'busy' }, 429, cors);
  recent.set(user, [...times, now]);

  let raw = '';
  try {
    raw = String((await req.json())?.url ?? '');
  } catch {
    return json({ error: 'url' }, 400, cors);
  }
  let url = raw.length <= 4000 ? checkUrl(raw) : null;
  if (!url) return json({ error: 'url' }, 400, cors);

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    let response: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!(await reachable(url, deps))) return json({ error: 'blocked' }, 400, cors);
      response = await deps.fetch(url, {
        redirect: 'manual',
        signal,
        headers: { accept: 'image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8', 'user-agent': USER_AGENT },
      });
      const location = response.headers.get('location');
      if (response.status >= 300 && response.status < 400 && location) {
        await response.body?.cancel();
        const next = checkUrl(new URL(location, url).href);
        if (!next) return json({ error: 'blocked' }, 400, cors);
        url = next;
        response = null;
        continue;
      }
      break;
    }
    if (!response) return json({ error: 'unreachable' }, 502, cors);
    if (!response.ok) {
      await response.body?.cancel();
      return json({ error: 'status', status: response.status }, 502, cors);
    }
    if (Number(response.headers.get('content-length') ?? 0) > MAX_BYTES) {
      await response.body?.cancel();
      return json({ error: 'size' }, 413, cors);
    }
    const bytes = await readAtMost(response, MAX_BYTES);
    if (!bytes) return json({ error: 'size' }, 413, cors);
    const type = sniffImage(bytes);
    if (type === 'page') return json({ error: 'page' }, 415, cors);
    if (!type) return json({ error: 'type' }, 415, cors);
    return new Response(bytes, {
      status: 200,
      headers: { ...corsHeaders(cors), 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
    });
  } catch {
    return json({ error: 'unreachable' }, 502, cors);
  }
}

// Le nom du site mène-t-il à une adresse publique ? (Une adresse IP écrite telle quelle a
// déjà été jugée par checkUrl.)
async function reachable(url: URL, deps: Deps): Promise<boolean> {
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return true;
  const addresses = await deps.resolve(host);
  return addresses.length > 0 && addresses.every(isPublicAddress);
}

// Lit la réponse, mais s'arrête (null) dès qu'elle dépasse la limite
async function readAtMost(response: Response, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!response.body) return new Uint8Array(0);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
    'access-control-max-age': '86400',
    vary: 'Origin',
  };
}

function json(body: { error: ErrorCode; status?: number }, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders(origin), 'content-type': 'application/json' } });
}
