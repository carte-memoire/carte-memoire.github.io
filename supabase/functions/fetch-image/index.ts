// Fonction Supabase « fetch-image » : le relais qui va chercher l'image d'un autre site
// (voir handler.ts). Mise en ligne : npx supabase functions deploy fetch-image
// (la vérification du jeton par Supabase est coupée, supabase/config.toml : c'est la
// fonction qui vérifie le membre, auprès du service d'authentification).
import { handle } from './handler.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';

// Le membre connecté : le service d'authentification de Supabase reconnaît-il le jeton ?
async function verifyUser(authorization: string, apikey: string | null): Promise<string | null> {
  const key = Deno.env.get('SUPABASE_ANON_KEY') || apikey;
  if (!SUPABASE_URL || !key) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { authorization, apikey: key } });
  if (!response.ok) return null;
  const user = await response.json().catch(() => null);
  return typeof user?.id === 'string' ? user.id : null;
}

// Les adresses IP d'un nom de site (IPv4 et IPv6). Sans réponse : liste vide (refusé).
async function resolve(host: string): Promise<string[]> {
  const [v4, v6] = await Promise.all([lookup(host, 'A'), lookup(host, 'AAAA')]);
  return [...v4, ...v6];
}

// Résolution par le système ; si l'environnement ne la permet pas, par DNS sur HTTPS
async function lookup(host: string, type: 'A' | 'AAAA'): Promise<string[]> {
  if (typeof Deno.resolveDns === 'function') {
    try {
      return await Deno.resolveDns(host, type);
    } catch (e) {
      if (e instanceof Deno.errors.NotFound) return [];
    }
  }
  try {
    const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(5000),
    });
    const answer = (await response.json())?.Answer as { type: number; data: string }[] | undefined;
    return (answer ?? []).filter((a) => a.type === (type === 'A' ? 1 : 28)).map((a) => a.data);
  } catch {
    return [];
  }
}

Deno.serve((req) => handle(req, { verifyUser, resolve, fetch }));
