// Garde-fous du relais « image d'un site » (handler.ts), sans réseau : testés à part
// (guard.test.ts).

// Le site qui a le droit d'appeler le relais depuis un navigateur : le site publié, son
// adresse GitHub Pages, et le serveur de développement (n'importe quel port local)
export function allowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return ['https://carte-memoire.app', 'https://www.carte-memoire.app', 'https://carte-memoire.github.io'].includes(origin)
    || /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(origin);
}

// Adresse de l'image : http ou https, port habituel, sans identifiants, vers un vrai site
// (pas une machine du réseau interne du serveur : c'est la protection « SSRF »).
// Renvoie l'adresse normalisée, ou null si elle est refusée.
export function checkUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== '80' && url.port !== '443') return null;
  const host = url.hostname.toLowerCase();
  if (!host) return null;
  // Adresse IP écrite telle quelle (le navigateur a déjà normalisé 0x7f.1, 2130706433…)
  const ip = host.startsWith('[') ? host.slice(1, -1) : host;
  if (isIpv4(ip) || ip.includes(':')) return isPublicAddress(ip) ? url : null;
  // Un nom de machine sans point (« intranet »), ou réservé au réseau local
  if (!host.includes('.')) return null;
  if (/(^|\.)(localhost|local|internal|intranet|lan|home|corp|home\.arpa|localdomain)$/.test(host)) return null;
  return url;
}

const isIpv4 = (s: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(s);

// Adresse joignable sur internet ? Non pour les réseaux privés, la machine elle-même, les
// adresses de lien local (169.254.x.x : celle des métadonnées des hébergeurs) et réservées
export function isPublicAddress(ip: string): boolean {
  if (isIpv4(ip)) {
    const [a, b, c] = ip.split('.').map(Number);
    if ([a, b, c].some((n) => n > 255)) return false;
    return !(
      a === 0 || a === 10 || a === 127 || a >= 224
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168)
      || (a === 192 && b === 0 && (c === 0 || c === 2))
      || (a === 198 && (b === 18 || b === 19))
      || (a === 198 && b === 51 && c === 100)
      || (a === 203 && b === 0 && c === 113)
    );
  }
  const words = ipv6Words(ip);
  if (!words) return false;
  // IPv4 glissée dans une IPv6 (::ffff:10.0.0.1, 64:ff9b::a00:1) : on juge l'IPv4
  const embedded = () => `${words[6] >> 8}.${words[6] & 255}.${words[7] >> 8}.${words[7] & 255}`;
  if (words.slice(0, 5).every((w) => w === 0) && words[5] === 0xffff) return isPublicAddress(embedded());
  if (words[0] === 0x64 && words[1] === 0xff9b && words.slice(2, 6).every((w) => w === 0)) return isPublicAddress(embedded());
  if (words.slice(0, 7).every((w) => w === 0)) return false; // :: et ::1
  const first = words[0];
  return !(
    (first & 0xfe00) === 0xfc00 // fc00::/7, réseau privé
    || (first & 0xffc0) === 0xfe80 // fe80::/10, lien local
    || (first & 0xff00) === 0xff00 // multidiffusion
    || (first === 0x2001 && words[1] === 0x0db8) // documentation
    || (first === 0x0100 && words.slice(1, 4).every((w) => w === 0)) // 100::/64, rejet
  );
}

// « 2001:db8::1 » → ses 8 mots de 16 bits (null si l'adresse est mal écrite)
function ipv6Words(ip: string): number[] | null {
  let s = ip.toLowerCase().replace(/%.*$/, '');
  // Fin en IPv4 (::ffff:1.2.3.4) : convertie en deux mots
  const v4 = s.match(/(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (v4) {
    const p = v4[1].split('.').map(Number);
    if (p.some((n) => n > 255)) return null;
    s = s.slice(0, -v4[1].length) + `${((p[0] << 8) | p[1]).toString(16)}:${((p[2] << 8) | p[3]).toString(16)}`;
  }
  const halves = s.split('::');
  if (halves.length > 2) return null;
  const part = (h: string) => (h ? h.split(':') : []);
  const head = part(halves[0]);
  const tail = halves.length === 2 ? part(halves[1]) : [];
  const missing = 8 - head.length - tail.length;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;
  const all = [...head, ...Array(halves.length === 2 ? missing : 0).fill('0'), ...tail];
  if (all.some((w) => !/^[0-9a-f]{1,4}$/.test(w))) return null;
  return all.map((w) => parseInt(w, 16));
}

// Le format réel du fichier, lu dans ses premiers octets (l'en-tête « Content-Type » d'un
// site n'est pas toujours juste). 'page' : c'est une page web, pas une image.
export function sniffImage(bytes: Uint8Array): string | 'page' | null {
  const at = (i: number, ...values: number[]) => values.every((v, k) => bytes[i + k] === v);
  const text = (i: number, s: string) => at(i, ...[...s].map((ch) => ch.charCodeAt(0)));
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (text(0, 'GIF87a') || text(0, 'GIF89a')) return 'image/gif';
  if (text(0, 'RIFF') && text(8, 'WEBP')) return 'image/webp';
  if (text(4, 'ftyp') && (text(8, 'avif') || text(8, 'avis'))) return 'image/avif';
  if (text(0, 'BM') && bytes.length > 26) return 'image/bmp';
  // Une page (ou une image SVG, refusée : c'est du texte qui peut contenir du code)
  const start = new TextDecoder().decode(bytes.slice(0, 512)).replace(/^﻿/, '').trimStart().toLowerCase();
  if (start.startsWith('<')) return start.includes('<svg') ? null : 'page';
  return null;
}
