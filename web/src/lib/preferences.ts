import { lang } from './i18n';
// Préférences retenues dans ce navigateur (simple confort : si le stockage
// est indisponible, on retombe sur les valeurs par défaut)

export const ALL_PLATFORMS = 'toutes';
export const DEFAULT_PLATFORM = 'PS1';
export const ALL_ZONES = 'toutes';
export const DEFAULT_ZONE = 'PAL';

const PLATFORM_KEY = 'carte-memoire:console';
const ZONE_KEY = 'carte-memoire:zone';

function read(key: string, fallback: string): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* stockage indisponible : sans importance */ }
}

export const rememberedPlatform = () => read(PLATFORM_KEY, DEFAULT_PLATFORM);
export const rememberPlatform = (value: string) => write(PLATFORM_KEY, value);
export const rememberedZone = () => read(ZONE_KEY, DEFAULT_ZONE);
export const rememberZone = (value: string) => write(ZONE_KEY, value);
// Zone du visiteur pour ordonner les versions : celle du catalogue, l'Europe si « toutes »
export const preferredZone = () => { const zone = rememberedZone(); return zone === ALL_ZONES ? DEFAULT_ZONE : zone; };

// Console des files de modération (jeux sans genre, jaquettes manquantes…) : choisie sur
// la page Modération, indépendamment de l'accueil et du catalogue
const MODERATION_PLATFORM_KEY = 'carte-memoire:console-moderation';
export const rememberedModerationPlatform = () => read(MODERATION_PLATFORM_KEY, rememberedPlatform());
export const rememberModerationPlatform = (value: string) => write(MODERATION_PLATFORM_KEY, value);

// Session ouverte par un lien « mot de passe oublié » (le temps de cet onglet) : seule
// elle donne accès à la page « nouveau mot de passe » sans code reçu par e-mail
const RECOVERY_KEY = 'carte-memoire:recuperation';
export function markRecovery(active: boolean) {
  try {
    if (active) sessionStorage.setItem(RECOVERY_KEY, '1');
    else sessionStorage.removeItem(RECOVERY_KEY);
  } catch { /* stockage indisponible : la page renverra vers « Mon compte » */ }
}
export function inRecovery(): boolean {
  try { return sessionStorage.getItem(RECOVERY_KEY) === '1'; } catch { return false; }
}

// Langue des versions : quand un jeu existe en plusieurs versions nationales semblables
// (FF7 PAL anglais, français, allemand, espagnol), on montre d'abord celle-ci, les
// autres sont repliées. Par défaut le français, langue du site.
const LANGUAGE_KEY = 'carte-memoire:langue';
export const ALL_LANGUAGES = 'toutes';
// Par défaut, la langue du site (français ou anglais)
export const DEFAULT_LANGUAGE: string = lang;
export const rememberedLanguage = () => read(LANGUAGE_KEY, DEFAULT_LANGUAGE);
export const rememberLanguage = (value: string) => write(LANGUAGE_KEY, value);

// Nombre de jeux par page dans les listes (0 = tout afficher), retenu pour chaque liste.
// Dans l'adresse : ?par=100 ou ?par=tout
export const PAGE_SIZES = [10, 20, 50, 100, 200, 1000, 0];
export const ALL_ITEMS = 'tout';

export function pageSizeFrom(value: string | null): number | null {
  if (value === ALL_ITEMS) return 0;
  const n = Number(value);
  return PAGE_SIZES.includes(n) && n > 0 ? n : null;
}
export const pageSizeParam = (size: number) => (size === 0 ? ALL_ITEMS : String(size));
export const rememberedPageSize = (list: string, fallback: number) => pageSizeFrom(read(`carte-memoire:par-page:${list}`, '')) ?? fallback;
export const rememberPageSize = (list: string, size: number) => write(`carte-memoire:par-page:${list}`, pageSizeParam(size));

const COLLECTION_VIEW_KEY = 'carte-memoire:vue-collection';
export type CollectionView = 'shelf' | 'grid' | 'list';
// L'étagère de tranches par défaut ; les jaquettes ou la liste pour qui les a choisies
export const rememberedCollectionView = (): CollectionView => {
  const value = read(COLLECTION_VIEW_KEY, 'shelf');
  return value === 'list' || value === 'grid' ? value : 'shelf';
};
export const rememberCollectionView = (value: CollectionView) => write(COLLECTION_VIEW_KEY, value);

// Déconnexion après inactivité, réglée pour CET appareil (un PC partagé n'a pas besoin
// du même délai qu'un téléphone personnel). Modérateurs : une journée au plus (leur compte
// peut modifier le catalogue). « Rester connecté sur cet appareil », à la connexion : 30 jours.
export const IDLE_CHOICES = [15, 30, 60, 240, 1440, 10080, 43200];
export const DEFAULT_IDLE_MINUTES = 60;
export const STAY_SIGNED_IN_MINUTES = 43200;
export const MODERATOR_MAX_IDLE_MINUTES = 1440;
const IDLE_KEY = 'carte-memoire:inactivite';
const ACTIVITY_KEY = 'carte-memoire:derniere-activite';

export function idleMinutes(moderator: boolean): number {
  const chosen = Number(read(IDLE_KEY, ''));
  const minutes = IDLE_CHOICES.includes(chosen) ? chosen : DEFAULT_IDLE_MINUTES;
  return moderator ? Math.min(minutes, MODERATOR_MAX_IDLE_MINUTES) : minutes;
}
export const rememberIdleMinutes = (minutes: number) => write(IDLE_KEY, String(minutes));
// La case « Rester connecté » est-elle cochée sur cet appareil (un délai d'au moins une journée) ?
export const staysSignedIn = () => (Number(read(IDLE_KEY, '')) || 0) >= 1440;

export const lastActivity = () => Number(read(ACTIVITY_KEY, '0')) || 0;
export const touchActivity = (at: number) => write(ACTIVITY_KEY, String(at));

// L'aspect d'un meuble de Ma collection (components/ShelfStyle.tsx, lib/room.ts) : le meuble
// (tablettes murales, bibliothèque, vitrine), la finition, l'épaisseur du bois et l'éclairage
export const SHELF_FURNITURE_VALUES = ['tablettes', 'bibliotheque', 'vitrine'] as const;
export const SHELF_FINISH_VALUES = ['noyer', 'chene', 'erable', 'ebene', 'noir', 'blanc', 'metal', 'verre', 'rouge', 'bleu', 'vert'] as const;
export const SHELF_THICKNESS_VALUES = ['fine', 'normale', 'epaisse', 'massive'] as const;
export const SHELF_LIGHT_VALUES = ['eteint', 'chaud', 'froid', 'rgb'] as const;
export type ShelfFurniture = (typeof SHELF_FURNITURE_VALUES)[number];
export type ShelfFinish = (typeof SHELF_FINISH_VALUES)[number];
export type ShelfThickness = (typeof SHELF_THICKNESS_VALUES)[number];
export type ShelfLight = (typeof SHELF_LIGHT_VALUES)[number];
export interface ShelfStyle { furniture: ShelfFurniture; finish: ShelfFinish; thickness: ShelfThickness; light: ShelfLight }
// Par défaut : une bibliothèque en noyer, éclairée d'une lumière chaude
export const DEFAULT_SHELF_STYLE: ShelfStyle = { furniture: 'bibliotheque', finish: 'noyer', thickness: 'normale', light: 'chaud' };

const oneOf = <T extends string>(values: readonly T[], value: unknown, fallback: T): T => ((values as readonly unknown[]).includes(value) ? value as T : fallback);
export function cleanShelfStyle(value: unknown, fallback: ShelfStyle = DEFAULT_SHELF_STYLE): ShelfStyle {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    furniture: oneOf(SHELF_FURNITURE_VALUES, v.furniture, fallback.furniture),
    finish: oneOf(SHELF_FINISH_VALUES, v.finish, fallback.finish),
    thickness: oneOf(SHELF_THICKNESS_VALUES, v.thickness, fallback.thickness),
    light: oneOf(SHELF_LIGHT_VALUES, v.light, fallback.light),
  };
}
