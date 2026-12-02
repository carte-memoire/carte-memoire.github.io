// Le style de la carte de collection choisi par le membre (components/ShareCard.tsx) : son
// design, sa police, sa couleur et ses jaquettes. Gardé avec son compte (profile.card_style,
// lisible par les visiteurs de sa collection publique) et sur l'appareil.
import { tr } from './i18n';

export const MAX_COVERS = 9;

// Les polices au choix (« design » : celle que le design a choisie)
export const CARD_FONT_IDS = ['design', 'bungee', 'orbitron', 'playfair', 'vt323', 'pixel', 'system'] as const;
export type CardFontId = (typeof CARD_FONT_IDS)[number];

// Les couleurs au choix, pour le pseudo et les chiffres : une claire pour les designs sombres,
// une foncée pour les designs clairs (toujours lisibles sur leur fond, voir cardStyle.test.ts)
export const ACCENTS = {
  vert: { bright: '#2fd6a6', deep: '#0b7a5c', name: () => tr('Vert') },
  rouge: { bright: '#ff7f8e', deep: '#b8283f', name: () => tr('Rouge') },
  rose: { bright: '#ff86d9', deep: '#a3237f', name: () => tr('Rose') },
  or: { bright: '#f1c75b', deep: '#8a5d00', name: () => tr('Or') },
  orange: { bright: '#ffa057', deep: '#a8460a', name: () => tr('Orange') },
  bleu: { bright: '#6bb8ff', deep: '#1d5bb8', name: () => tr('Bleu') },
  violet: { bright: '#b49bff', deep: '#5b35c4', name: () => tr('Violet') },
  neutre: { bright: '#ffffff', deep: '#16161b', name: () => tr('Blanc ou noir') },
} as const;
export type AccentId = keyof typeof ACCENTS;
export const ACCENT_IDS = Object.keys(ACCENTS) as AccentId[];

export interface CardStyle {
  theme: string;
  font: CardFontId;
  accent: AccentId | null; // null : les couleurs du design
  covers: string[] | null; // les jeux choisis, dans l'ordre ; null : les premiers de la collection
}

export const DEFAULT_CARD_STYLE: CardStyle = { theme: 'classique', font: 'design', accent: null, covers: null };

// Ce que la base ou l'appareil a gardé, réduit aux valeurs connues (une valeur inconnue
// reprend celle d'office) ; null si ce n'est pas un style du tout
export function cleanCardStyle(raw: unknown, themeIds: readonly string[]): CardStyle | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const covers = Array.isArray(r.covers)
    ? [...new Set(r.covers.filter((k): k is string => typeof k === 'string' && k.length > 0 && k.length <= 40))].slice(0, MAX_COVERS)
    : [];
  return {
    theme: typeof r.theme === 'string' && themeIds.includes(r.theme) ? r.theme : DEFAULT_CARD_STYLE.theme,
    font: CARD_FONT_IDS.includes(r.font as CardFontId) ? (r.font as CardFontId) : 'design',
    accent: ACCENT_IDS.includes(r.accent as AccentId) ? (r.accent as AccentId) : null,
    covers: covers.length > 0 ? covers : null,
  };
}

// Ce qui part dans la base : un objet versionné
export function cardStyleValue(s: CardStyle) {
  return { v: 1, theme: s.theme, font: s.font, accent: s.accent, ...(s.covers ? { covers: s.covers } : {}) };
}

export function sameCardStyle(a: CardStyle | null, b: CardStyle | null): boolean {
  if (!a || !b) return a === b;
  return a.theme === b.theme && a.font === b.font && a.accent === b.accent && (a.covers ?? []).join() === (b.covers ?? []).join();
}

// Contraste entre deux couleurs (#rrggbb), comme le calculent les règles d'accessibilité (WCAG)
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
