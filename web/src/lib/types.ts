// Types des données lues dans Supabase (sous-ensemble des tables, côté affichage)

export type Zone = 'NTSC-J' | 'NTSC-U' | 'PAL' | 'region_free';
export type EditionType = 'standard' | 'reissue' | 'collector' | 'demo' | 'promo' | 'bundle' | 'compilation';
export type DatePrecision = 'day' | 'month' | 'year';
export type ItemStatus = 'owned' | 'wanted';
export type ItemCondition = 'sealed' | 'resealed' | 'like_new' | 'very_good' | 'good' | 'fair' | 'poor';
export type AcquisitionType = 'new' | 'used' | 'gift' | 'trade';
export type TradeStatus = 'for_trade' | 'for_sale';
export type PlayStatus = 'unplayed' | 'playing' | 'finished' | 'completed';
export type Extra = 'poster' | 'registration_card' | 'inserts' | 'stickers' | 'map' | 'soundtrack' | 'outer_box' | 'reversible_cover' | 'other';
export type ImageType = 'front' | 'back' | 'spine' | 'disc' | 'manual' | 'screenshot';
export type UserRole = 'member' | 'moderator' | 'admin';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface SearchResult {
  id: number;
  title: string;
  // Adresse de la fiche (ps1/final-fantasy-vii)
  slug: string | null;
  first_release_date: string | null;
  matched_title: string;
  release_count: number;
  cover_path: string | null;
  // Code produit de la version trouvée, si la recherche portait sur un code
  matched_code: string | null;
  // Consoles du jeu (PS1, PS2…), de la plus ancienne à la plus récente
  platforms?: string[] | null;
  // Aucun titre ne contenait tous les mots : titre proche (faute de frappe), proposé à défaut
  approximate?: boolean;
}

export interface Region {
  id: number;
  code: string;
  name: string;
  type: 'world' | 'zone' | 'country';
  parent_id: number | null;
}

export interface Platform {
  id: number;
  name: string;
  short_name: string;
}

// Console avec son constructeur et son nombre de jeux (fonction list_platforms)
export interface PlatformInfo extends Platform {
  manufacturer: string | null;
  generation: number | null;
  type: 'home' | 'handheld' | 'hybrid';
  game_count: number;
  // Première et dernière année de sortie connues de ses jeux (null : aucun jeu daté)
  first_year: number | null;
  last_year: number | null;
}

// Format de boîtier d'une version (release.case_format) : les exceptions à la règle du site
export type CaseStyle = 'normal' | 'double';

export interface ReleaseImage {
  id: number;
  type: ImageType;
  path: string;
}

export interface Release {
  id: number;
  game_id: number;
  zone: Zone | null;
  local_title: string;
  edition_type: EditionType;
  edition_name: string | null;
  product_code: string | null;
  media_count: number | null;
  // Boîtier, quand ce n'est pas celui de la console et de la zone (null : l'habituel ; PS1 : le
  // boîtier double dès 3 disques, lib/cases.ts)
  case_format?: CaseStyle | null;
  languages: string[];
  reissue_of: number | null;
  // Pays pour lequel la boîte a été imprimée (même disque, boîtes différentes)
  box_region?: { code: string; name: string } | null;
  platform: { id: number; short_name: string; name?: string; launch_date?: string | null; spec_fields?: SpecField[] };
  specs?: Record<string, unknown>;
  release_region: { release_date: string | null; date_precision: DatePrecision | null; region: { id?: number; code: string; name: string } }[];
  release_company: { role: string; era_name?: string | null; company: { id: number; name: string } }[];
  image: ReleaseImage[];
}

// Une caractéristique propre à une console (platform.spec_fields), ex. « Blocs de carte mémoire »
export interface SpecField {
  key: string;
  label: string;
  type: 'integer' | 'boolean' | 'choice' | 'multi_choice';
  min?: number;
  max?: number;
  options?: { value: string; label: string }[];
}

export interface Game {
  id: number;
  title: string;
  slug: string | null;
  summary: string | null;
  summary_source: string | null;
  // Introduction de l'article Wikipédia en anglais : version anglaise du site, et
  // version française quand il n'y a pas de résumé en français
  summary_en: string | null;
  summary_en_source: string | null;
  first_release_date: string | null;
  first_release_precision: DatePrecision | null;
  game_developer: { studio_era_name?: string | null; company: { id: number; name: string } }[];
  game_series: { series: { id: number; name: string } }[];
  genres_reviewed: boolean;
  game_genre: { genre: GenreInfo }[];
  release: Release[];
}

// Un genre (« Action-RPG ») et ses familles (RPG, Action) ; sans famille, c'est un thème
export interface GenreInfo {
  id: number;
  name: string;
  families: GenreFamily[];
}

export interface CollectionItem {
  id: number;
  status: ItemStatus;
  condition: ItemCondition | null;
  has_box: boolean | null;
  has_manual: boolean | null;
  has_media: boolean | null;
  purchase_price: number | null;
  purchase_date: string | null;
  notes: string | null;
  acquisition: AcquisitionType | null;
  purchase_place: string | null;
  has_spine_card: boolean | null;
  trade_status: TradeStatus | null;
  // Place sur l'étagère, choisie par le collectionneur (null : pas encore placé)
  shelf_position: number | null;
  // Possédé : où il est rangé, à qui il est prêté, ce que la boîte contient en plus, où on en
  // est dans le jeu ; recherché : priorité (1 haute à 3 basse) et prix maximum. Tout est privé.
  storage_location: string | null;
  loaned_to: string | null;
  extras: Extra[] | null;
  play_status: PlayStatus | null;
  wanted_priority: number | null;
  max_price: number | null;
  // Ajouté à la collection le… (graphiques « Dans le temps »)
  created_at?: string;
  release: {
    id: number;
    zone: Zone | null;
    local_title: string;
    edition_type: EditionType;
    edition_name: string | null;
    product_code: string | null;
    media_count?: number | null;
    case_format?: CaseStyle | null;
    reissue_of: number | null;
    languages: string[];
    box_region?: { code: string; name: string } | null;
    platform: { id?: number; short_name: string };
    image: ReleaseImage[];
    game: { id: number; title: string; slug: string | null; first_release_date: string | null };
  };
}

export interface Profile {
  id: string;
  username: string;
  role: UserRole;
  public_collection: boolean;
  avatar: string | null;
}

export interface ReleaseProposal {
  platform_id: number;
  zone: Zone | null;
  local_title: string;
  product_code?: string;
  edition_type: EditionType;
  edition_name?: string;
  languages: string[];
  region_code?: string;
  release_date?: string;
  date_precision?: DatePrecision;
  publisher_name?: string;
  developer_name?: string;
  // Studio choisi dans la liste (sinon, le nom tapé : nouveau studio à vérifier)
  publisher_id?: number;
  developer_id?: number;
  // Boîte imprimée pour un pays (code de région : FR, DE, europe…)
  box_region_code?: string;
}

export interface Submission {
  id: number;
  action: 'create' | 'update' | 'delete';
  target: string;
  data: {
    game?: { title: string };
    game_id?: number;
    release?: ReleaseProposal;
    cover_path?: string;
    // Image proposée pour une version : le verso ('back') ou la tranche ('spine') ; sans lui, la
    // jaquette (recto)
    image_type?: 'front' | 'back' | 'spine';
    no_cover?: boolean;
    summary?: string;
    // Correction champ par champ (lib/corrections.ts)
    changes?: Record<string, unknown>;
  };
  target_id?: number | null;
  sources: string | null;
  status: SubmissionStatus;
  review_note: string | null;
  created_at: string;
  created_game_id?: number | null;
  author?: { username: string; avatar?: string | null } | null;
}

// Familles de genres (RPG, Course…) : filtres du catalogue et progression
export type GenreFamily =
  | 'action' | 'adventure' | 'rpg' | 'platform' | 'fighting' | 'shooter' | 'racing' | 'sports'
  | 'puzzle' | 'strategy' | 'simulation' | 'music' | 'horror' | 'visual_novel' | 'party' | 'education';

// Filtre « possession » du catalogue
export type Ownership = 'owned' | 'missing' | 'wanted';

// Une version dans une ligne du catalogue, avec ce que la personne connectée en possède
export interface CatalogRelease {
  id: number;
  local_title: string;
  product_code: string | null;
  // Absent tant que la migration 20261010190300 n'est pas envoyée
  languages?: string[];
  // Pays de la boîte (migration 20261010190700)
  box_country?: string | null;
  zone: Zone | null;
  edition_type: EditionType;
  edition_name: string | null;
  platform: { short_name: string };
  owned: boolean;
  wanted: boolean;
  copies: number;
  owned_item: number | null;
  wanted_item: number | null;
  // Compilation rangée sous un autre jeu (son id) qui contient celui-ci (migration 20261128103100)
  compilation_of?: number | null;
}

// Une ligne du catalogue (fonction catalog_games) : un jeu et ses versions
export interface CatalogRow {
  id: number;
  title: string;
  slug: string | null;
  display_title: string;
  release_date: string | null;
  cover_path: string | null;
  cover_other_zone: boolean;
  releases: CatalogRelease[];
  owned: boolean;
  wanted: boolean;
  total_count: number;
}

// Progression (fonction collection_progress) : jeux possédés sur jeux existants
export interface ProgressRow {
  // origin : décompte des jeux de la zone par origine (japan, other, unknown)
  scope: 'zone' | 'family' | 'origin';
  code: string;
  total: number;
  owned: number;
  wanted: number;
}

// Erreur signalée par un membre (table report)
export type ReportKind = 'genre' | 'title' | 'release' | 'cover' | 'duplicate' | 'other';
export interface Report {
  id: number;
  game_id: number;
  release_id: number | null;
  kind: ReportKind;
  message: string;
  status: 'open' | 'resolved' | 'rejected';
  review_note: string | null;
  created_at: string;
  reviewed_at: string | null;
  author?: { username: string; avatar?: string | null } | null;
  game?: { id: number; title: string } | null;
}

// Une modification du catalogue (table catalog_change)
export interface CatalogChange {
  id: number;
  table_name: 'game' | 'release' | 'game_genre' | 'image' | 'release_region' | 'release_barcode' | 'game_developer' | 'release_company';
  row_key: string;
  game_id: number | null;
  action: 'insert' | 'update' | 'delete';
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  changed_at: string;
  undone_at: string | null;
  author?: { username: string; avatar?: string | null } | null;
  undoer?: { username: string; avatar?: string | null } | null;
}

// Un studio (développeur ou éditeur) et son nombre de jeux (fonction search_companies)
export interface CompanyResult {
  id: number;
  name: string;
  country: string | null;
  wikidata_id: string | null;
  developed: number;
  published: number;
}

// Résumé d'un studio sur une console (fonction company_summary)
export interface CompanySummary extends CompanyResult {
  first_year: number | null;
  last_year: number | null;
}

// Une version retrouvée par son code-barres (fonction releases_by_barcode)
export interface BarcodeMatch {
  release_id: number;
  game_id: number;
  game_title: string;
  game_slug: string | null;
  local_title: string;
  zone: Zone | null;
  edition_type: EditionType;
  edition_name: string | null;
  languages: string[];
  platform: string;
  barcode: string;
}
