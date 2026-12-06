// Export et import d'une collection au format CSV : colonnes, reconnaissance des
// en-têtes (« Code », « Titre », « État »… quel que soit le tableur d'origine)
// et lecture des valeurs (« Très bon état », « oui », « 15,00 € », « 12/05/2024 »…).
import { CONDITIONS, EXTRAS, PLAY_STATUSES, acquisitionLabel, conditionLabel, editionLabel, extrasLabel, playStatusLabel, priorityLabel, searchKey, tradeStatusLabel } from './format';
import { normalizeBarcode } from './barcode';
import type { AcquisitionType, CollectionItem, ItemCondition, ItemStatus, TradeStatus, Zone, Extra, PlayStatus } from './types';


// ---------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------
export const EXPORT_HEADERS = [
  'id_version', 'statut', 'titre', 'jeu', 'console', 'zone', 'edition', 'code_produit', 'etat',
  'boite', 'notice', 'disque', 'spine_card', 'obtenu', 'lieu_achat', 'prix_achat', 'date_achat', 'echange', 'notes',
  'rangement', 'prete_a', 'en_plus', 'progression', 'priorite', 'prix_max',
];

const yesNo = (value: boolean | null) => (value === null ? '' : value ? 'oui' : 'non');
const price = (value: number | null) => (value === null ? '' : Number(value).toFixed(2).replace('.', ','));

export function itemToRow(item: CollectionItem): string[] {
  const r = item.release;
  return [
    String(r.id), item.status === 'owned' ? 'possédé' : 'recherché', r.local_title, r.game.title, r.platform.short_name,
    r.zone ?? '', editionLabel(r), r.product_code ?? '', conditionLabel(item.condition),
    yesNo(item.has_box), yesNo(item.has_manual), yesNo(item.has_media), yesNo(item.has_spine_card),
    acquisitionLabel(item.acquisition), item.purchase_place ?? '', price(item.purchase_price), item.purchase_date ?? '',
    tradeStatusLabel(item.trade_status), item.notes ?? '',
    item.storage_location ?? '', item.loaned_to ?? '', extrasLabel(item.extras), playStatusLabel(item.play_status),
    priorityLabel(item.wanted_priority), price(item.max_price),
  ];
}

// Modèle à remplir pour qui part de zéro (repris en aperçu dans la fenêtre d'import). Chaque ligne
// est trouvée dans le catalogue sans rien à vérifier : FF VII et Vagrant Story par leur code
// (versions françaises), Crash Bandicoot par son titre et son édition, Ico par son titre, sa console et sa zone
export const TEMPLATE_ROWS = [
  EXPORT_HEADERS,
  ['', 'possédé', 'Final Fantasy VII', '', 'PS1', 'PAL', 'Black Label', 'SCES-00868', 'Très bon état', 'oui', 'oui', 'oui', '', 'D’occasion', 'Brocante', '15,00', '2024-05-12', '', 'Disque 2 un peu rayé', 'Meuble salon', '', 'Poster', 'Terminé', '', ''],
  ['', 'possédé', 'Crash Bandicoot', '', 'PS1', 'PAL', 'Platinum', '', 'Bon état', 'oui', 'oui', 'oui', '', '', '', '', '', 'À échanger', '', '', '', '', '', '', ''],
  ['', 'recherché', 'Vagrant Story', '', 'PS1', 'PAL', '', 'SLES-02755', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Haute', '30,00'],
  ['', 'possédé', 'Ico', '', 'PS2', 'PAL', '', '', 'Bon état', 'non', 'non', 'oui', '', 'Cadeau', '', '', '', '', 'Disque seul', '', '', '', 'En cours', '', ''],
];


// Le même modèle en classeur Excel, avec une liste de choix dans les colonnes aux valeurs
// connues : les mots proposés sont ceux que l'import reconnaît (tests). L'édition reste libre
// (Excel prévient seulement), les autres refusent une valeur hors liste.
const CHOICES: Record<string, { values: string[]; strict: boolean }> = {
  statut: { values: ["possédé", "recherché"], strict: true },
  console: { values: ["PS1", "PS2", "NES", "FDS", "SNES", "N64", "GB", "GBC", "GBA", "GC", "MD", "DC"], strict: true },
  zone: { values: ["PAL", "NTSC-U", "NTSC-J"], strict: true },
  edition: { values: ["Black Label", "Standard", "Platinum", "Greatest Hits", "The Best", "PSone Books", "Collector"], strict: false },
  etat: { values: ["Neuf sous blister", "Reblisté", "Comme neuf", "Très bon état", "Bon état", "État moyen", "Mauvais état"], strict: true },
  boite: { values: ["oui", "non"], strict: true },
  notice: { values: ["oui", "non"], strict: true },
  disque: { values: ["oui", "non"], strict: true },
  spine_card: { values: ["oui", "non"], strict: true },
  obtenu: { values: ["Neuf", "D’occasion", "Cadeau", "Échange"], strict: true },
  echange: { values: ["À vendre", "À échanger"], strict: true },
  progression: { values: ["Pas joué", "En cours", "Terminé", "Fini à 100 %"], strict: true },
  priorite: { values: ["Haute", "Moyenne", "Basse"], strict: true },
};
const WIDTHS: Record<string, number> = { titre: 28, jeu: 22, edition: 14, code_produit: 14, etat: 18, obtenu: 14, lieu_achat: 16, notes: 30, rangement: 16, en_plus: 18, progression: 14 };
export const TEMPLATE_SHEET = {
  name: "Collection",
  rows: TEMPLATE_ROWS,
  widths: EXPORT_HEADERS.map((h) => WIDTHS[h] ?? Math.max(9, h.length + 3)),
  choices: EXPORT_HEADERS.flatMap((h, column) => (CHOICES[h] ? [{ column, ...CHOICES[h] }] : [])),
};

// ---------------------------------------------------------------------
// Import : reconnaissance des colonnes
// ---------------------------------------------------------------------
export type Field =
  | 'release_id' | 'status' | 'title' | 'game' | 'platform' | 'zone' | 'edition' | 'code' | 'barcode' | 'completeness' | 'condition'
  | 'has_box' | 'has_manual' | 'has_media' | 'has_spine_card' | 'acquisition' | 'purchase_place'
  | 'purchase_price' | 'purchase_date' | 'trade_status' | 'notes'
  | 'storage_location' | 'loaned_to' | 'extras' | 'play_status' | 'wanted_priority' | 'max_price';

// En-têtes acceptés, sans accents ni ponctuation (« Lieu d'achat » → « lieudachat »). Ceux du
// site, des tableurs, et des exports d'autres applications de collection (CLZ Games :
// « Collection Status », « Completeness », « Purchase Store »… ; PriceCharting :
// « console-name », « product-name »…).
const ALIASES: Record<Field, string[]> = {
  release_id: ['idversion', 'releaseid'],
  status: ['statut', 'status', 'collectionstatus', 'statutcollection', 'ownership', 'possession', 'liste', 'list'],
  title: ['titre', 'title', 'nom', 'name', 'titredujeu', 'productname', 'gametitle', 'gamename', 'titrejeu'],
  game: ['jeu', 'game'],
  platform: ['console', 'plateforme', 'platform', 'systeme', 'system', 'consolename', 'platformname'],
  zone: ['zone', 'region'],
  edition: ['edition', 'version'],
  code: ['codeproduit', 'code', 'serial', 'reference', 'ref', 'productcode', 'serialnumber', 'serialno', 'catalognumber', 'catalogno'],
  barcode: ['codebarre', 'codebarres', 'codeabarres', 'barcode', 'ean', 'ean13', 'upc', 'gtin'],
  completeness: ['completeness', 'completude', 'contenu', 'cib', 'loosecibnew', 'includes', 'include', 'includestring'],
  condition: ['etat', 'condition', 'itemcondition', 'gamecondition'],
  has_box: ['boite', 'boitier', 'box'],
  has_manual: ['notice', 'manuel', 'manual'],
  has_media: ['disque', 'disc', 'cd', 'support'],
  has_spine_card: ['spinecard', 'spine', 'obi'],
  acquisition: ['obtenu', 'acquisition', 'provenance', 'neufoccasion'],
  purchase_place: ['lieuachat', 'lieudachat', 'lieu', 'boutique', 'magasin', 'ou', 'purchasestore', 'store', 'shop', 'boughtat', 'purchaseplace'],
  purchase_price: ['prixachat', 'prixdachat', 'prix', 'price', 'paye', 'cout', 'purchaseprice', 'pricepaid', 'paid', 'prixpaye'],
  purchase_date: ['dateachat', 'datedachat', 'date', 'purchasedate', 'datepurchased', 'purchased', 'dateacquired'],
  trade_status: ['echange', 'trade', 'avendre', 'vente', 'fortrade', 'forsale'],
  notes: ['notes', 'note', 'commentaire', 'commentaires', 'remarque', 'remarques', 'comments', 'comment'],
  storage_location: ['rangement', 'emplacement', 'rangeou', 'location', 'storage', 'storagelocation', 'shelf'],
  loaned_to: ['pretea', 'prete', 'pret', 'loanedto', 'loan', 'lentto'],
  extras: ['enplus', 'contenuenplus', 'extras', 'bonus', 'goodies'],
  play_status: ['progression', 'avancement', 'playstatus', 'completion', 'joue'],
  wanted_priority: ['priorite', 'priority'],
  max_price: ['prixmax', 'prixmaximum', 'maxprice', 'maximumprice'],
};

export const FIELD_LABELS: Record<Field, string> = {
  release_id: 'Identifiant', status: 'Statut', title: 'Titre', game: 'Jeu', platform: 'Console', zone: 'Zone',
  edition: 'Édition', code: 'Code produit', barcode: 'Code-barres', completeness: 'Contenu', condition: 'État', has_box: 'Boîte', has_manual: 'Notice', has_media: 'Disque',
  has_spine_card: 'Spine card', acquisition: 'Obtenu', purchase_place: "Lieu d'achat", purchase_price: 'Prix',
  purchase_date: "Date d'achat", trade_status: 'Échange', notes: 'Notes',
  storage_location: 'Rangement', loaned_to: 'Prêté à', extras: 'En plus', play_status: 'Progression', wanted_priority: 'Priorité', max_price: 'Prix maximum',
};

export type ColumnMap = Partial<Record<Field, number>>;

export function mapColumns(header: string[]): ColumnMap {
  const keys = header.map(searchKey);
  const map: ColumnMap = {};
  const used = new Set<number>();
  for (const [field, aliases] of Object.entries(ALIASES) as [Field, string[]][]) {
    const index = keys.findIndex((key, i) => !used.has(i) && aliases.includes(key));
    if (index >= 0) {
      map[field] = index;
      used.add(index);
    }
  }
  return map;
}

// Pour retrouver un jeu, il faut au moins un identifiant, un code, un code-barres ou un titre
export const canMatch = (map: ColumnMap) => ['release_id', 'code', 'barcode', 'title', 'game'].some((f) => map[f as Field] !== undefined);


// ---------------------------------------------------------------------
// Import : lecture des valeurs
// (undefined = valeur présente mais non reconnue : elle est ignorée et signalée)
// ---------------------------------------------------------------------
function parseZone(value: string): Zone | null | undefined {
  const k = searchKey(value);
  if (!k) return null;
  if (['pal', 'eu', 'eur', 'fr', 'france', 'uk'].includes(k) || k.startsWith('europe')) return 'PAL';
  if (['ntscu', 'usa', 'us', 'na'].includes(k) || k.startsWith('amerique') || k.startsWith('northamerica')) return 'NTSC-U';
  if (['ntscj', 'jp', 'jap', 'japan'].includes(k) || k.startsWith('japon')) return 'NTSC-J';
  return undefined;
}

// La console : son code sur le site (PS2, SNES…), quel que soit le nom donné (« Sony
// PlayStation 2 », « Super Famicom », « Sega Genesis », « PAL Playstation 2 » chez
// PriceCharting…), et la zone quand le nom la dit (Famicom → Japon, Genesis → Amérique,
// « PAL » ou « JP » devant le nom)
const PLATFORM_WORDS: Record<string, [string, Zone?]> = {
  playstation: ['PS1'], playstation1: ['PS1'], sonyplaystation: ['PS1'], ps1: ['PS1'], psx: ['PS1'], psone: ['PS1'], ps: ['PS1'],
  playstation2: ['PS2'], sonyplaystation2: ['PS2'], ps2: ['PS2'],
  nes: ['NES'], nintendoentertainmentsystem: ['NES'], nintendones: ['NES'], famicom: ['NES', 'NTSC-J'], nintendofamicom: ['NES', 'NTSC-J'],
  famicomdisksystem: ['FDS', 'NTSC-J'], disksystem: ['FDS', 'NTSC-J'], fds: ['FDS', 'NTSC-J'],
  snes: ['SNES'], supernintendo: ['SNES'], supernes: ['SNES'], supernintendoentertainmentsystem: ['SNES'],
  superfamicom: ['SNES', 'NTSC-J'], sfc: ['SNES', 'NTSC-J'],
  n64: ['N64'], nintendo64: ['N64'],
  gameboy: ['GB'], gb: ['GB'], nintendogameboy: ['GB'],
  gameboycolor: ['GBC'], gameboycolour: ['GBC'], gbc: ['GBC'],
  gameboyadvance: ['GBA'], gba: ['GBA'],
  gamecube: ['GC'], nintendogamecube: ['GC'], ngc: ['GC'], gc: ['GC'],
  megadrive: ['MD'], segamegadrive: ['MD'], md: ['MD'], genesis: ['MD', 'NTSC-U'], segagenesis: ['MD', 'NTSC-U'],
  dreamcast: ['DC'], segadreamcast: ['DC'], dc: ['DC'],
};
const ZONE_WORDS: Record<string, Zone> = {
  pal: 'PAL', eu: 'PAL', eur: 'PAL', europe: 'PAL', ntscj: 'NTSC-J', jp: 'NTSC-J', jpn: 'NTSC-J', japan: 'NTSC-J', japanese: 'NTSC-J', japon: 'NTSC-J',
  ntscu: 'NTSC-U', us: 'NTSC-U', usa: 'NTSC-U', ntsc: 'NTSC-U',
};

export function parsePlatform(value: string): { code: string; zone: Zone | null } | null | undefined {
  const words = value.split(/[^\p{L}\p{N}]+/u).map(searchKey).filter(Boolean);
  if (!words.length) return null;
  const zone = words.map((w) => ZONE_WORDS[w]).find(Boolean) ?? null;
  const found = PLATFORM_WORDS[words.filter((w) => !ZONE_WORDS[w]).join('')];
  return found ? { code: found[0], zone: zone ?? found[1] ?? null } : undefined;
}

// Le contenu de l'exemplaire en un mot (« Loose », « CIB », « New » chez CLZ Games et
// PriceCharting, « complet », « jeu seul »…) : boîte, notice, jeu, et « neuf » = sous blister
interface Contents { has_box: boolean; has_manual: boolean; has_media: boolean; sealed?: boolean }
const LOOSE: Contents = { has_box: false, has_manual: false, has_media: true };
const CIB: Contents = { has_box: true, has_manual: true, has_media: true };
const SEALED: Contents = { ...CIB, sealed: true };
const BOX_GAME: Contents = { has_box: true, has_manual: false, has_media: true };
const CONTENTS_WORDS: Record<string, Contents> = {
  loose: LOOSE, jeuseul: LOOSE, disqueseul: LOOSE, cartoucheseule: LOOSE, sansboite: LOOSE, cartonly: LOOSE, disconly: LOOSE, gameonly: LOOSE,
  cib: CIB, complete: CIB, completeinbox: CIB, complet: CIB, graded: CIB,
  new: SEALED, sealed: SEALED, nib: SEALED, neuf: SEALED, sousblister: SEALED,
  boxonly: { has_box: true, has_manual: false, has_media: false }, boiteseule: { has_box: true, has_manual: false, has_media: false },
  manualonly: { has_box: false, has_manual: true, has_media: false }, noticeseule: { has_box: false, has_manual: true, has_media: false },
  sansnotice: BOX_GAME, boxandgame: BOX_GAME, gameandbox: BOX_GAME, boitejeu: BOX_GAME, boitetjeu: BOX_GAME,
};

function parseContents(value: string): Contents | null | undefined {
  const k = searchKey(value);
  return k ? CONTENTS_WORDS[k] : null;
}

const CONDITION_WORDS: Record<string, ItemCondition> = {
  ...Object.fromEntries(CONDITIONS.flatMap((c) => [[searchKey(c.label), c.value], [searchKey(c.value), c.value]])),
  // Libellés du site dans les deux langues : un fichier exporté en français se réimporte
  // aussi en anglais, et inversement
  neufsousblister: 'sealed', commeneuf: 'like_new', tresbonetat: 'very_good', bonetat: 'good', etatmoyen: 'fair', mauvaisetat: 'poor',
  newsealed: 'sealed', sealed: 'sealed', resealed: 'resealed', verygood: 'very_good', good: 'good', fair: 'fair', poor: 'poor',
  neuf: 'sealed', sousblister: 'sealed', blister: 'sealed', scelle: 'sealed', neufscelle: 'sealed',
  rebliste: 'resealed', reblister: 'resealed',
  quasineuf: 'like_new', mint: 'like_new', likenew: 'like_new',
  tresbon: 'very_good', tbe: 'very_good', excellent: 'very_good',
  bon: 'good', be: 'good',
  moyen: 'fair', correct: 'fair', abe: 'fair', assezbonetat: 'fair',
  mauvais: 'poor', abime: 'poor',
};

function parseCondition(value: string): ItemCondition | null | undefined {
  const k = searchKey(value);
  return k ? CONDITION_WORDS[k] : null;
}

function parseBool(value: string): boolean | null | undefined {
  if (/^[✓✔☑]$/.test(value.trim())) return true;
  const k = searchKey(value);
  if (!k) return null;
  if (['oui', 'o', 'yes', 'y', 'x', '1', 'true', 'vrai', 'ok'].includes(k)) return true;
  if (['non', 'n', 'no', '0', 'false', 'faux'].includes(k)) return false;
  return undefined;
}

function parseAcquisition(value: string): AcquisitionType | null | undefined {
  const k = searchKey(value);
  if (!k) return null;
  if (k.includes('occasion') || k.includes('used') || k.includes('secondhand')) return 'used';
  if (k.includes('cadeau') || k.includes('offert') || k.includes('gift')) return 'gift';
  if (k.includes('echang') || k.includes('trade')) return 'trade';
  if (k.includes('neuf') || k.includes('new')) return 'new';
  return undefined;
}

function parseTrade(value: string): TradeStatus | null | undefined {
  const k = searchKey(value);
  if (!k || ['non', 'no', 'garde', 'jelegarde', 'keep', 'imkeepingit'].includes(k)) return null;
  if (k.includes('vend') || k.includes('sale')) return 'for_sale';
  if (k.includes('echang') || k.includes('trade')) return 'for_trade';
  return undefined;
}

// Ce que la boîte contient en plus, séparé par des virgules (« Poster, carte d'enregistrement »)
const EXTRA_WORDS: Record<string, Extra> = {
  ...Object.fromEntries(EXTRAS.flatMap((x) => [[searchKey(x.label), x.value], [searchKey(x.value), x.value]])),
  registrationcard: 'registration_card', carteenregistrement: 'registration_card', pubs: 'inserts', publicites: 'inserts', catalogue: 'inserts',
  stickers: 'stickers', autocollant: 'stickers', map: 'map', carte: 'map', ost: 'soundtrack', cdaudio: 'soundtrack', sleeve: 'outer_box',
  slipcover: 'outer_box', outerbox: 'outer_box', reversible: 'reversible_cover', reversiblecover: 'reversible_cover',
};

function parseExtras(value: string): Extra[] | null | undefined {
  const parts = value.split(/[,;/+]/).map(searchKey).filter(Boolean);
  if (!parts.length) return null;
  const found = parts.map((k) => EXTRA_WORDS[k]);
  return found.every(Boolean) ? [...new Set(found)] : undefined;
}

// Où on en est dans le jeu
const PLAY_WORDS: Record<string, PlayStatus> = {
  ...Object.fromEntries(PLAY_STATUSES.flatMap((x) => [[searchKey(x.label), x.value], [searchKey(x.value), x.value]])),
  nonjoue: 'unplayed', jamaisjoue: 'unplayed', notplayed: 'unplayed', backlog: 'unplayed',
  commence: 'playing', inprogress: 'playing', termine: 'finished', fini: 'finished', beaten: 'finished', finished: 'finished',
  100: 'completed', '100pourcent': 'completed', finia100: 'completed', completed: 'completed', platine: 'completed',
};

function parsePlay(value: string): PlayStatus | null | undefined {
  const k = searchKey(value);
  return k ? PLAY_WORDS[k] : null;
}

function parsePriority(value: string): number | null | undefined {
  const k = searchKey(value);
  if (!k) return null;
  if (['1', 'haute', 'high', 'urgent'].includes(k)) return 1;
  if (['2', 'moyenne', 'medium', 'normale', 'normal'].includes(k)) return 2;
  if (['3', 'basse', 'low', 'faible'].includes(k)) return 3;
  return undefined;
}

function parseStatus(value: string): ItemStatus {
  const k = searchKey(value);
  return k.includes('recherch') || ['wanted', 'wish', 'souhait', 'manquant', 'envie', 'onorder', 'ordered', 'commande'].some((w) => k.includes(w)) ? 'wanted' : 'owned';
}

// Statut d'une autre application : « For Sale » / « For Trade » (gardé, proposé), « Sold »
// (vendu : plus dans la collection, la ligne n'est pas importée)
function statusExtras(value: string): { trade: TradeStatus | null; sold: boolean } {
  const k = searchKey(value);
  if (['sold', 'vendu', 'vendue', 'vendus'].includes(k)) return { trade: null, sold: true };
  if (k.includes('forsale') || k.includes('avendre') || k === 'envente') return { trade: 'for_sale', sold: false };
  if (k.includes('fortrade') || k.includes('aechanger')) return { trade: 'for_trade', sold: false };
  return { trade: null, sold: false };
}

function parsePrice(value: string): number | null | undefined {
  const text = value.replace(/\s|€|eur/gi, '').replace(',', '.');
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) && n >= 0 && n <= 99999 ? Math.round(n * 100) / 100 : undefined;
}

// « 2024-05-12 », « 12/05/2024 », « 12.05.2024 » ; pas de date dans le futur
function parseDate(value: string): string | null | undefined {
  const text = value.trim();
  if (!text) return null;
  let parts: string[] | null = null;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text);
  if (m) parts = [m[1], m[2], m[3]];
  else if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(text))) parts = [m[3], m[2], m[1]];
  if (!parts) return undefined;
  const iso = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  const valid = !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso;
  return valid && iso <= new Date().toISOString().slice(0, 10) ? iso : undefined;
}


// ---------------------------------------------------------------------
// Import : une ligne du fichier
// ---------------------------------------------------------------------
export interface ImportValues {
  status: ItemStatus;
  condition: ItemCondition | null;
  has_box: boolean | null;
  has_manual: boolean | null;
  has_media: boolean | null;
  has_spine_card: boolean | null;
  acquisition: AcquisitionType | null;
  purchase_place: string | null;
  purchase_price: number | null;
  purchase_date: string | null;
  trade_status: TradeStatus | null;
  notes: string | null;
  storage_location: string | null;
  loaned_to: string | null;
  extras: Extra[] | null;
  play_status: PlayStatus | null;
  wanted_priority: number | null;
  max_price: number | null;
}

export interface ImportRow {
  line: number; // numéro de ligne dans le fichier, en-tête compris
  cells: string[];
  label: string; // ce que la ligne désigne, pour l'affichage
  match: { release_id?: string; code?: string; barcode?: string; title?: string; zone?: Zone; edition?: string; platform?: string };
  // Exemplaire vendu (statut « Sold » d'une autre application) : la ligne n'est pas importée
  sold: boolean;
  values: ImportValues;
  warnings: string[];
}

export function parseRow(cells: string[], map: ColumnMap, line: number): ImportRow {
  const get = (field: Field) => (map[field] === undefined ? '' : (cells[map[field]!] ?? '').trim());
  const warnings: string[] = [];
  function read<T>(field: Field, parser: (value: string) => T | null | undefined): T | null {
    const raw = get(field);
    const value = parser(raw);
    if (value === undefined) {
      warnings.push(`${FIELD_LABELS[field]} : « ${raw} » non reconnu, ignoré`);
      return null;
    }
    return value;
  }

  const title = get('title') || get('game');
  const platform = read('platform', parsePlatform);
  // La zone de la colonne « zone », sinon celle que dit le nom de la console
  const zone = read('zone', parseZone) ?? platform?.zone ?? null;
  const code = get('code');
  const rawBarcode = get('barcode');
  const barcode = rawBarcode ? normalizeBarcode(rawBarcode) : null;
  if (rawBarcode && !barcode) warnings.push(`${FIELD_LABELS.barcode} : « ${rawBarcode} » non reconnu, ignoré`);
  const place = get('purchase_place');
  const notes = get('notes');
  const extras = statusExtras(get('status'));
  const contents = read('completeness', parseContents);
  return {
    line,
    cells,
    label: [title, code || barcode].filter(Boolean).join(' · ') || `Identifiant ${get('release_id')}`,
    match: {
      release_id: get('release_id') || undefined,
      code: code || undefined,
      barcode: barcode ?? undefined,
      title: title || undefined,
      zone: zone ?? undefined,
      edition: get('edition') || undefined,
      platform: platform?.code,
    },
    sold: extras.sold,
    values: {
      status: parseStatus(get('status')),
      condition: read('condition', parseCondition) ?? (contents?.sealed ? 'sealed' : null),
      // Une colonne par élément l'emporte ; sinon le contenu en un mot (« CIB », « Loose »…)
      has_box: read('has_box', parseBool) ?? contents?.has_box ?? null,
      has_manual: read('has_manual', parseBool) ?? contents?.has_manual ?? null,
      has_media: read('has_media', parseBool) ?? contents?.has_media ?? null,
      has_spine_card: read('has_spine_card', parseBool),
      acquisition: read('acquisition', parseAcquisition),
      purchase_place: place ? place.slice(0, 80) : null,
      purchase_price: read('purchase_price', parsePrice),
      purchase_date: read('purchase_date', parseDate),
      trade_status: read('trade_status', parseTrade) ?? extras.trade,
      notes: notes ? notes.slice(0, 500) : null,
      storage_location: get('storage_location').slice(0, 60) || null,
      loaned_to: get('loaned_to').slice(0, 60) || null,
      extras: read('extras', parseExtras),
      play_status: read('play_status', parsePlay),
      wanted_priority: read('wanted_priority', parsePriority),
      max_price: read('max_price', parsePrice),
    },
    warnings,
  };
}

// Ce qui est envoyé à la base : les détails d'un exemplaire possédé ne sont
// pas gardés pour un jeu recherché (la base le refuserait)
export function toInsert(values: ImportValues, releaseId: number) {
  const owned = values.status === 'owned';
  return {
    release_id: releaseId,
    status: values.status,
    condition: owned ? values.condition : null,
    has_box: owned ? values.has_box : null,
    has_manual: owned ? values.has_manual : null,
    has_media: owned ? values.has_media : null,
    has_spine_card: owned ? values.has_spine_card : null,
    acquisition: owned ? values.acquisition : null,
    purchase_place: owned ? values.purchase_place : null,
    purchase_price: owned ? values.purchase_price : null,
    purchase_date: owned ? values.purchase_date : null,
    trade_status: owned ? values.trade_status : null,
    storage_location: owned ? values.storage_location : null,
    loaned_to: owned ? values.loaned_to : null,
    extras: owned ? values.extras : null,
    play_status: owned ? values.play_status : null,
    wanted_priority: owned ? null : values.wanted_priority,
    max_price: owned ? null : values.max_price,
    notes: values.notes,
  };
}
