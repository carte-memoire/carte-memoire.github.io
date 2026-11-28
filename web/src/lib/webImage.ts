import { supabase } from './supabase';
import { imageFromClipboard } from './images';
import { tr } from './i18n';

// Image d'un autre site : glissée depuis un autre onglet, ou son adresse collée.
// La page ne peut pas la télécharger elle-même (politique de sécurité du site,
// vite.config.ts, et la plupart des sites interdisent qu'une autre page lise leurs
// images) : le relais du serveur (supabase/functions/fetch-image) va la chercher.

// Ce qu'on fait glisser ressemble-t-il à une image (fichier, ou image d'une page) ?
export function isImageDrag(data: DataTransfer | null): boolean {
  const types = Array.from(data?.types ?? []);
  return types.includes('Files') || types.includes('text/uri-list') || types.includes('text/html');
}

// L'image glissée ou collée : le fichier s'il y en a un, sinon l'image à l'adresse donnée
// (relais du serveur). Les données du glisser-déposer se lisent tout de suite, pendant
// l'événement : seul le téléchargement attend. null : rien qui ressemble à une image.
export function imageFromTransfer(data: DataTransfer | null): Promise<File> | null {
  const file = imageFromClipboard(data);
  if (file) return Promise.resolve(file);
  const url = droppedImageUrl(data);
  return url ? fetchWebImage(url) : null;
}

// L'adresse de l'image glissée depuis une page : celle de la balise <img> (la plus grande
// de ses tailles proposées), sinon le lien glissé, sinon le texte s'il est une adresse
export function droppedImageUrl(data: DataTransfer | null): string | null {
  if (!data) return null;
  const list = data.getData('text/uri-list').split(/\r?\n/).map((l) => l.trim()).find((l) => l && !l.startsWith('#')) ?? '';
  const html = data.getData('text/html');
  if (html) {
    // Document inerte : rien n'y est exécuté ni chargé
    const img = new DOMParser().parseFromString(html, 'text/html').querySelector('img');
    const src = img && imageSource(img, list);
    if (src) return src;
  }
  return imageUrlFromText(list) ?? imageUrlFromText(data.getData('text/plain'));
}

// Un texte collé ou glissé qui est une adresse d'image (http, https, ou image intégrée data:)
export function imageUrlFromText(text: string | null | undefined): string | null {
  const s = (text ?? '').trim();
  if (/^data:image\/[\w+.-]+;base64,/i.test(s)) return s;
  if (!/^https?:\/\/\S+$/i.test(s)) return null;
  try {
    return new URL(s).href;
  } catch {
    return null;
  }
}

function imageSource(img: Element, base: string): string | null {
  const absolute = (u: string | null | undefined) => {
    if (!u) return null;
    try {
      return imageUrlFromText(new URL(u.trim(), base || undefined).href);
    } catch {
      return null;
    }
  };
  // srcset : « petite.jpg 320w, grande.jpg 1200w » ou « a.jpg 1x, b.jpg 2x »
  const best = (img.getAttribute('srcset') ?? '').split(',').map((part) => {
    const [url, size = '1x'] = part.trim().split(/\s+/);
    return { url, size: parseFloat(size) || 1 };
  }).filter((c) => c.url).sort((a, b) => b.size - a.size)[0];
  const src = img.getAttribute('src');
  // Image chargée « plus tard » : la vraie adresse attend dans un autre attribut
  const lazy = img.getAttribute('data-src') ?? img.getAttribute('data-original') ?? img.getAttribute('data-lazy-src');
  const placeholder = !src || (src.startsWith('data:') && src.length < 400);
  return absolute(best?.url) ?? (placeholder ? absolute(lazy) : null) ?? absolute(src);
}

// Télécharge l'image par le relais du serveur (ou la décode, si elle est intégrée à la page)
export async function fetchWebImage(url: string): Promise<File> {
  if (url.startsWith('data:')) return dataUrlFile(url);
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error(tr('Reconnecte-toi pour charger une image depuis un site.'));
  let response: Response;
  try {
    response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fetch-image`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${session.access_token}`,
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ url }),
    });
  } catch {
    throw new Error(UNAVAILABLE());
  }
  const type = response.headers.get('content-type') ?? '';
  if (response.ok && type.startsWith('image/')) {
    const name = decodeURIComponent(new URL(url).pathname.split('/').pop() || 'image') || 'image';
    return new File([await response.blob()], name, { type });
  }
  const body = (await response.json().catch(() => null)) as { error?: string; status?: number } | null;
  throw new Error(relayMessage(body?.error, body?.status));
}

const UNAVAILABLE = () => tr("Le chargement depuis un site n'est pas disponible pour le moment : sur le site, fais un clic droit sur l'image, « Copier l'image », puis colle-la ici.");

export function relayMessage(code: string | undefined, status?: number): string {
  switch (code) {
    case 'auth': return tr('Reconnecte-toi pour charger une image depuis un site.');
    case 'url': return tr("Ce n'est pas l'adresse d'une image : elle doit commencer par https://.");
    case 'blocked': return tr('Cette adresse ne mène pas à un site public : elle ne peut pas être chargée.');
    case 'page': return tr("Cette adresse mène à une page, pas à l'image : sur le site, fais un clic droit sur l'image, puis « Copier l'adresse de l'image ».");
    case 'type': return tr("Ce n'est pas une image lisible (JPEG, PNG, WebP, GIF ou AVIF).");
    case 'size': return tr('Image trop lourde (15 Mo maximum).');
    case 'busy': return tr("Beaucoup d'images chargées d'un coup : attends une minute avant la suivante.");
    case 'status':
      return status === 404 || status === 410
        ? tr("Aucune image à cette adresse (erreur {0}) : elle a peut-être changé. Reprends l'adresse sur le site.", status)
        : tr("Le site refuse de donner cette image (erreur {0}) : sur le site, fais un clic droit sur l'image, « Copier l'image », puis colle-la ici.", status ?? '?');
    case 'unreachable': return tr("Le site ne répond pas : sur le site, fais un clic droit sur l'image, « Copier l'image », puis colle-la ici.");
    default: return UNAVAILABLE();
  }
}

// Image intégrée à la page (data:image/…;base64,…) : décodée ici, sans connexion
function dataUrlFile(url: string): File {
  const match = url.match(/^data:(image\/[\w+.-]+);base64,(.*)$/is);
  if (!match || match[1].toLowerCase() === 'image/svg+xml') throw new Error(tr("Ce n'est pas une image lisible (JPEG, PNG, WebP, GIF ou AVIF)."));
  let binary: string;
  try {
    binary = atob(match[2].replace(/\s+/g, ''));
  } catch {
    throw new Error(tr("Ce n'est pas une image lisible (JPEG, PNG, WebP, GIF ou AVIF)."));
  }
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new File([bytes], 'image', { type: match[1].toLowerCase() });
}
