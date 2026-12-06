import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { downloadCsv, parseCsv, readTextFile, toCsv } from '../lib/csv';
import { canMatch, FIELD_LABELS, mapColumns, parseRow, TEMPLATE_ROWS, TEMPLATE_SHEET, toInsert, type Field, type ImportRow } from '../lib/collectionCsv';
import { editionLabel, formatNumber } from '../lib/format';
import { errorMessage } from '../lib/errors';
import type { CatalogRelease, CollectionItem } from '../lib/types';
import { Dialog } from './Dialog';
import { downloadXlsx } from '../lib/xlsx';
import { tr } from '../lib/i18n';

const MAX_SIZE = 2 * 1024 * 1024; // 2 Mo
const MAX_ROWS = 5000;
const MATCH_BATCH = 1000; // la base accepte 2 000 lignes par appel
const INSERT_BATCH = 500;
const SHOWN = 300; // lignes affichées dans l'aperçu (les autres sont importées aussi)

type Choice = Pick<CatalogRelease, 'id' | 'local_title' | 'zone' | 'edition_type' | 'edition_name' | 'product_code' | 'platform'>;

interface ReviewRow extends ImportRow {
  releaseId: number | null;
  method: 'id' | 'code' | 'title' | null;
  needsReview: boolean;
  choices: Choice[];
  include: boolean;
}

interface MatchResult {
  row_index: number;
  release_id: number;
  method: 'id' | 'code' | 'title';
  needs_review: boolean;
  choices: Choice[];
}

const choiceLabel = (c: Choice) => [c.local_title, c.zone ?? tr('zone ?'), editionLabel(c), c.product_code].filter(Boolean).join(' · ');

// Import d'une collection depuis un fichier CSV : lecture, aperçu à vérifier, ajout
export function CollectionImport({ open, onClose, onImported, existing }: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  existing: CollectionItem[];
}) {
  const [step, setStep] = useState<'file' | 'review' | 'done'>('file');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [header, setHeader] = useState<string[]>([]);
  const [columns, setColumns] = useState<Field[]>([]);
  const [rows, setRows] = useState<ReviewRow[]>([]);
  const [skipExisting, setSkipExisting] = useState(true);
  const [filter, setFilter] = useState<'all' | 'review' | 'missing'>('all');
  const [added, setAdded] = useState(0);

  useEffect(() => {
    if (!open) return;
    setStep('file');
    setBusy('');
    setError('');
    setRows([]);
    setFilter('all');
    setSkipExisting(true);
  }, [open]);

  // Versions déjà dans la collection, avec le même statut (possédé ou recherché)
  const owned = useMemo(() => new Set(existing.map((i) => `${i.release.id}:${i.status}`)), [existing]);
  const isDuplicate = (row: ReviewRow) => row.releaseId !== null && owned.has(`${row.releaseId}:${row.values.status}`);
  const willImport = (row: ReviewRow) => row.include && row.releaseId !== null && !(skipExisting && isDuplicate(row));

  async function readFile(file: File | undefined) {
    if (!file) return;
    setError('');
    if (file.size > MAX_SIZE) return setError(tr('Fichier trop lourd (2 Mo au plus).'));
    setBusy(tr('Lecture du fichier…'));
    try {
      const table = parseCsv(await readTextFile(file));
      if (table.length < 2) throw new Error(tr("Le fichier est vide, ou il n'a qu'une ligne : la première ligne doit contenir les noms des colonnes."));
      const map = mapColumns(table[0]);
      if (!canMatch(map)) {
        throw new Error(tr('Aucune colonne pour retrouver les jeux : il faut au moins « titre », « code_produit » ou « id_version » (voir le modèle).'));
      }
      const data = table.slice(1);
      if (data.length > MAX_ROWS) throw new Error(tr('{0} lignes : {1} au plus par import.', formatNumber(data.length), formatNumber(MAX_ROWS)));
      const parsed = data.map((cells, i) => parseRow(cells, map, i + 2));

      const review: ReviewRow[] = parsed.map((row) => ({ ...row, releaseId: null, method: null, needsReview: false, choices: [], include: false }));
      for (let start = 0; start < parsed.length; start += MATCH_BATCH) {
        setBusy(tr('Recherche des jeux… {0} / {1}', formatNumber(Math.min(start + MATCH_BATCH, parsed.length)), formatNumber(parsed.length)));
        const { data: found, error } = await supabase.rpc('match_import_rows', { rows: parsed.slice(start, start + MATCH_BATCH).map((r) => r.match) });
        if (error) throw error;
        for (const m of found as MatchResult[]) {
          Object.assign(review[start + m.row_index], {
            // Exemplaire vendu (« Sold ») : retrouvé, mais pas coché
            releaseId: m.release_id, method: m.method, needsReview: m.needs_review, choices: m.choices, include: !parsed[start + m.row_index].sold,
          });
        }
      }
      setHeader(table[0]);
      setColumns(Object.keys(map) as Field[]);
      setRows(review);
      setStep('review');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy('');
    }
  }

  function updateRow(line: number, changes: Partial<ReviewRow>) {
    setRows((list) => list.map((r) => (r.line === line ? { ...r, ...changes } : r)));
  }

  async function runImport() {
    const selected = rows.filter(willImport);
    setError('');
    let done = 0;
    try {
      for (let start = 0; start < selected.length; start += INSERT_BATCH) {
        setBusy(tr('Ajout à ta collection… {0} / {1}', formatNumber(done), formatNumber(selected.length)));
        const batch = selected.slice(start, start + INSERT_BATCH).map((r) => toInsert(r.values, r.releaseId!));
        const { error } = await supabase.from('collection_item').insert(batch);
        if (error) throw error;
        done += batch.length;
      }
      setAdded(done);
      setStep('done');
      onImported();
    } catch (err) {
      setError(`${errorMessage(err)}${done ? tr(" ({0} lignes ajoutées avant l'erreur)", formatNumber(done)) : ''}`);
      if (done) onImported();
    } finally {
      setBusy('');
    }
  }

  // Lignes non importées (introuvables ou décochées), dans leur format d'origine
  function downloadLeftovers() {
    const left = rows.filter((r) => !willImport(r) && !(skipExisting && isDuplicate(r)));
    downloadCsv('carte-memoire-lignes-non-importees.csv', toCsv([header, ...left.map((r) => r.cells)]));
  }

  const found = rows.filter((r) => r.releaseId !== null && !r.needsReview).length;
  const toReview = rows.filter((r) => r.needsReview).length;
  const missing = rows.filter((r) => r.releaseId === null).length;
  const duplicates = rows.filter(isDuplicate).length;
  const count = rows.filter(willImport).length;
  const visible = rows.filter((r) => filter === 'all' || (filter === 'review' ? r.needsReview : r.releaseId === null));
  const leftovers = rows.filter((r) => !willImport(r) && !(skipExisting && isDuplicate(r))).length;

  return (
    <Dialog open={open} onClose={onClose} title={tr('Importer une collection (CSV)')} wide>
      {error && <p className="error" role="alert">{error}</p>}
      {busy && <p className="loading">{busy}</p>}

      {step === 'file' && !busy && (
        <>
          <ImportSteps />
          <div className="actions">
            <label className="button button-primary">
              {tr('Choisir un fichier')}
              <input type="file" accept=".csv,.txt,text/csv" className="sr-only" onChange={(e) => { readFile(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <button type="button" className="button" onClick={() => downloadXlsx('carte-memoire-modele.xlsx', TEMPLATE_SHEET)}
              title={tr('Un classeur avec des listes de choix (console, zone, état…), à enregistrer en CSV une fois rempli')}>
              {tr('Modèle Excel')}
            </button>
            <button type="button" className="button" onClick={() => downloadCsv('carte-memoire-modele.csv', toCsv(TEMPLATE_ROWS))}>
              {tr('Modèle CSV')}
            </button>
          </div>
          <ImportColumns />
        </>
      )}

      {step === 'review' && !busy && (
        <>
          <p className="import-summary">
            <span className="import-ok">✓ {formatNumber(found)}{tr(' trouvé{0?s}', found > 1)}</span>
            <span className="import-review">⚠ {formatNumber(toReview)}{tr(' à vérifier')}</span>
            <span className="import-missing">✕ {formatNumber(missing)}{tr(' introuvable{0?s}', missing > 1)}</span>
          </p>
          <p className="muted small">{tr('Colonnes reconnues : ')}{columns.map((c) => tr(FIELD_LABELS[c])).join(', ')}.</p>
          {duplicates > 0 && (
            <label className="switch">
              <input type="checkbox" checked={skipExisting} onChange={(e) => setSkipExisting(e.target.checked)} />
              {tr('Ignorer les ')}{formatNumber(duplicates)}{tr(' ligne{0?s} déjà dans ma collection (pour ne pas créer de doubles)', duplicates > 1)}
            </label>
          )}

          <div className="zone-switch" role="group" aria-label={tr('Lignes affichées')}>
            {([['all', tr('Toutes ({0})', formatNumber(rows.length))], ['review', tr('À vérifier ({0})', formatNumber(toReview))], ['missing', tr('Introuvables ({0})', formatNumber(missing))]] as const).map(([value, label]) => (
              <button key={value} type="button" className={filter === value ? 'zone-option active' : 'zone-option'} aria-pressed={filter === value} onClick={() => setFilter(value)}>
                {label}
              </button>
            ))}
          </div>

          <ul className="import-list">
            {visible.slice(0, SHOWN).map((row) => {
              const duplicate = skipExisting && isDuplicate(row);
              const state = row.releaseId === null ? 'missing' : row.needsReview ? 'review' : 'ok';
              return (
                <li key={row.line} className={`import-row import-${state}${duplicate ? ' is-duplicate' : ''}`}>
                  <input type="checkbox" checked={row.include && !duplicate} disabled={row.releaseId === null || duplicate}
                    onChange={(e) => updateRow(row.line, { include: e.target.checked })} aria-label={tr('Importer la ligne {0}', row.line)} />
                  <span className="import-line">L{row.line}</span>
                  <span className="import-source">
                    <span className="import-label">{row.label}</span>
                    {row.values.status === 'wanted' && <span className="badge">{tr('recherché')}</span>}
                  </span>
                  <span className="import-target">
                    {row.releaseId === null && <span className="muted">{tr('Introuvable dans le catalogue')}</span>}
                    {row.releaseId !== null && row.choices.length > 1 && (
                      <select value={row.releaseId} onChange={(e) => updateRow(row.line, { releaseId: Number(e.target.value), needsReview: false })}
                        aria-label={tr('Version pour la ligne {0}', row.line)}>
                        {row.choices.map((c) => <option key={c.id} value={c.id}>{choiceLabel(c)}</option>)}
                      </select>
                    )}
                    {row.releaseId !== null && row.choices.length === 1 && <span>{choiceLabel(row.choices[0])}</span>}
                    {duplicate && <span className="muted small">{tr('Déjà dans ta collection')}</span>}
                    {row.warnings.map((w) => <span key={w} className="import-warning">{w}</span>)}
                  </span>
                </li>
              );
            })}
          </ul>
          {visible.length > SHOWN && (
            <p className="muted small">{tr('… et ')}{formatNumber(visible.length - SHOWN)}{tr(' autres lignes, traitées de la même façon.')}</p>
          )}

          <div className="actions">
            <button type="button" className="button" onClick={() => setStep('file')}>{tr('Autre fichier')}</button>
            <button type="button" className="button button-primary" disabled={count === 0} onClick={runImport}>
              {tr('Importer ')}{formatNumber(count)}{tr(' ligne{0?s}', count > 1)}
            </button>
          </div>
        </>
      )}

      {step === 'done' && !busy && (
        <>
          <p className="success">{formatNumber(added)}{tr(' ligne{0?s} ajoutée{1?s} à ta collection.', added > 1, added > 1)}</p>
          {leftovers > 0 && (
            <p>
              {formatNumber(leftovers)}{tr(" ligne{0?s} n'{1?ont:a} pas été importée{2?s}.", leftovers > 1, leftovers > 1, leftovers > 1)}{' '}
              <button type="button" className="link-button" onClick={downloadLeftovers}>{tr('Les télécharger')}</button>{tr(' pour les corriger ou les proposer au catalogue.')}
            </p>
          )}
          <div className="actions">
            <button type="button" className="button button-primary" onClick={onClose}>{tr('Terminer')}</button>
          </div>
        </>
      )}
    </Dialog>
  );
}

// Le mode d'emploi, avant de choisir le fichier : les étapes, du tableur à l'import
function ImportSteps() {
  return (
    <>
      <p>{tr("Ajoute d'un coup tous tes jeux depuis un tableau : un fichier Excel, LibreOffice ou Google Sheets, ou l'export d'une autre application de collection (CLZ Games, PriceCharting…).")}</p>
      <ol className="import-steps">
        <li>
          <strong>{tr('Prépare ton tableau.')}</strong>{' '}
          {tr("Pars du modèle (boutons ci-dessous, quatre exemples à remplacer), de ton propre tableau ou d'un export d'une autre application. Le modèle Excel propose une liste de choix dans les colonnes console, zone, édition, statut, état, boîte, notice, disque… : clique sur une case, puis sur la flèche.")}
        </li>
        <li>
          <strong>{tr('Une ligne par exemplaire.')}</strong>{' '}
          {tr("La première ligne donne le nom des colonnes, chaque ligne suivante est un jeu (deux exemplaires du même jeu : deux lignes). Une seule colonne est obligatoire, pour retrouver le jeu : titre, code_produit, code_barres ou id_version. Les cases vides sont permises.")}
          <SheetExample />
        </li>
        <li>
          <strong>{tr('Enregistre-le au format CSV.')}</strong>
          <ul className="import-howto">
            <li>{tr('Excel : Fichier › Enregistrer sous › « CSV UTF-8 (délimité par des virgules) ».')}</li>
            <li>{tr('LibreOffice : Fichier › Enregistrer sous › « Texte CSV », jeu de caractères « Unicode (UTF-8) ».')}</li>
            <li>{tr('Google Sheets : Fichier › Télécharger › « Valeurs séparées par des virgules (.csv) ».')}</li>
          </ul>
        </li>
        <li>
          <strong>{tr('Choisis le fichier, puis vérifie.')}</strong>{' '}
          {tr('Le site cherche chaque jeu dans le catalogue et range les lignes : ')}
          <span className="import-ok">✓ {tr('trouvé')}</span>{', '}
          <span className="import-review">⚠ {tr('à vérifier')}</span>{tr(' (plusieurs versions possibles : choisis la bonne dans la liste), ')}
          <span className="import-missing">✕ {tr('introuvable')}</span>
          {tr(". Décoche ce que tu ne veux pas ajouter. Rien n'est ajouté avant le bouton « Importer ».")}
        </li>
        <li>
          <strong>{tr('Les lignes non importées')}</strong>{' '}
          {tr('se téléchargent à la fin, pour les corriger ou proposer les jeux manquants au catalogue.')}
        </li>
      </ol>
    </>
  );
}

// L'exemple, tel qu'il apparaît dans un tableur : les lignes du modèle à télécharger
// (TEMPLATE_ROWS, quatre jeux trouvés tels quels dans le catalogue), sur les colonnes les plus
// utiles. Ce tableau-là, recopié seul, s'importe aussi
const SHEET_COLUMNS = ["titre", "console", "zone", "edition", "code_produit", "statut", "etat", "boite", "notice", "disque", "prix_achat"];

function SheetExample() {
  const [header, ...rows] = TEMPLATE_ROWS;
  const index = SHEET_COLUMNS.map((name) => header.indexOf(name));
  const table = [SHEET_COLUMNS, ...rows.map((row) => index.map((i) => row[i]))];
  return (
    <figure className="sheet-example">
      <div className="sheet-scroll">
        <table>
          <thead>
            <tr><th className="sheet-corner" />{SHEET_COLUMNS.map((_, i) => <th key={i}>{String.fromCharCode(65 + i)}</th>)}</tr>
          </thead>
          <tbody>
            {table.map((row, r) => (
              <tr key={r} className={r === 0 ? "sheet-head" : undefined}>
                <th>{r + 1}</th>
                {row.map((cell, c) => <td key={c}>{cell}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sheet-tabs"><span>carte-memoire-modele</span></div>
      <figcaption className="muted small">{tr("Un exemple dans un tableur : la ligne 1 donne les colonnes, puis un jeu par ligne. Le modèle à télécharger contient ces quatre jeux, avec toutes les colonnes.")}</figcaption>
    </figure>
  );
}

// Les colonnes, une par une : ce qu'on y met, avec un exemple (les noms anglais des autres
// applications sont reconnus aussi : collectionCsv.ts)
function ImportColumns() {
  const columns: [string, string, string][] = [
    ['titre', tr('Le titre de ta version, tel qu’écrit sur la boîte.'), 'Final Fantasy VII'],
    ['console', tr('PS1, PS2, NES, SNES, N64, GB, GBC, GBA, GC, MD, DC, ou le nom complet.'), 'PlayStation 2'],
    ['zone', tr('PAL, NTSC-U ou NTSC-J (Europe, USA, Japon marchent aussi).'), 'PAL'],
    ['edition', tr('Black Label, Platinum, Collector…'), 'Platinum'],
    ['code_produit', tr('Le code imprimé sur la tranche ou le disque : le plus sûr pour trouver la bonne version.'), 'SCES-00867'],
    ['code_barres', tr('Le code EAN ou UPC sous la boîte.'), '0711719…'],
    ['id_version', tr('Rempli par « Exporter » : à laisser vide dans un tableau fait à la main.'), ''],
    ['statut', tr('possédé ou recherché (une ligne « vendu » est retrouvée mais pas cochée).'), tr('possédé')],
    ['contenu', tr('En un mot : Loose (jeu seul), CIB (complet), New (neuf sous blister).'), 'CIB'],
    ['boite, notice, disque, spine_card', tr('oui ou non (x et 1 marchent aussi).'), tr('oui')],
    ['etat', tr('Neuf sous blister, Comme neuf, Très bon état, Bon état, État moyen, Mauvais état.'), tr('Très bon état')],
    ['obtenu', tr('Neuf, d’occasion, cadeau ou échange.'), tr('D’occasion')],
    ['prix_achat, prix_max', tr('En euros, avec une virgule ou un point.'), '15,00'],
    ['date_achat', tr('JJ/MM/AAAA ou AAAA-MM-JJ.'), '12/05/2024'],
    ['echange', tr('À vendre, À échanger, ou vide.'), tr('À échanger')],
    ['en_plus', tr('Ce que la boîte contient en plus, séparé par des virgules.'), tr('Poster')],
    ['progression', tr('Pas joué, En cours, Terminé, Fini à 100 %.'), tr('Terminé')],
    ['priorite', tr('Pour un jeu recherché : Haute, Moyenne ou Basse.'), tr('Haute')],
    ['lieu_achat, rangement, prete_a, notes', tr('Texte libre.'), tr('Brocante')],
  ];
  return (
    <>
      <details className="import-columns">
        <summary>{tr('Les colonnes, une par une')}</summary>
        <p className="muted small">{tr('Les noms de colonnes peuvent être en français ou en anglais, avec ou sans accents ; les colonnes inconnues sont ignorées.')}</p>
        <table>
          <thead><tr><th>{tr('Colonne')}</th><th>{tr('À mettre')}</th><th>{tr('Exemple')}</th></tr></thead>
          <tbody>
            {columns.map(([name, what, example]) => (
              <tr key={name}><td><code>{name}</code></td><td>{what}</td><td>{example}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
      <p className="muted small">
        <strong>{tr('Exporter')}</strong>{tr(' (en haut de Ma collection) télécharge toute ta collection dans ce même format : une sauvegarde, à rouvrir dans un tableur. Réimporter un fichier ajoute des lignes sans rien remplacer, et les jeux déjà dans ta collection sont ignorés pour ne pas créer de doubles.')}
      </p>
    </>
  );
}
