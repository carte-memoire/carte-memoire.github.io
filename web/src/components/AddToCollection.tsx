import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { ACQUISITIONS, CONDITIONS, TRADE_STATUSES, zoneOrderFrom, EXTRAS, PLAY_STATUSES, PRIORITIES } from '../lib/format';
import { preferredZone } from '../lib/preferences';
import { errorMessage } from '../lib/errors';
import { RELEASE_FIELDS } from '../lib/queries';
import { compilationsContaining } from '../lib/compilations';
import { standInFor } from '../lib/images';
import type { AcquisitionType, CollectionItem, ItemCondition, ItemStatus, Release, SearchResult, TradeStatus, Extra, PlayStatus } from '../lib/types';
import { Dialog } from './Dialog';
import { GameSearch } from './GameSearch';
import { Cover } from './Cover';
import { ReleaseSummary } from './ReleaseSummary';
import { useConfirm } from './Confirm';
import { tr } from '../lib/i18n';
import { priceCategory, priceCategoryLabel, priceText, useReleasePrices } from '../lib/prices';
import { notifyCollectionChanged } from '../lib/trophies';
import { hasSpineCard as consoleHasSpineCard, mediaName } from '../lib/cases';

// Ce qui vient d'être enregistré (pour le message de confirmation)
export interface SavedItem {
  releaseId: number;
  title: string;
  status: ItemStatus;
  edited: boolean;
  // PS1 japonaise : l'exemplaire a-t-il son obi ? (le boîtier qui s'ouvre le montre ou non)
  spineCard?: boolean | null;
}

// « Mario est dans ta collection. », « … dans ta liste de recherche. », « Exemplaire enregistré. »
export function savedText(saved: SavedItem): string {
  if (saved.edited) return tr('Exemplaire enregistré.');
  return saved.status === 'owned'
    ? tr('« {0} » est dans ta collection.', saved.title)
    : tr('« {0} » est dans ta liste de recherche.', saved.title);
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (saved: SavedItem) => void;
  // Ouvrir directement sur une sortie (depuis la fiche d'un jeu)…
  initialReleaseId?: number | null;
  // …ou modifier un exemplaire existant
  editItem?: CollectionItem | null;
  // Exemplaire retiré depuis la fenêtre « Modifier » (le bouton n'apparaît que si elle est fournie)
  onRemoved?: (item: CollectionItem) => void;
}

type Step = 'search' | 'release' | 'details';

export function AddToCollection({ open, onClose, onSaved, initialReleaseId, editItem, onRemoved }: Props) {
  const [step, setStep] = useState<Step>('search');
  const [game, setGame] = useState<SearchResult | null>(null);
  const [releases, setReleases] = useState<Release[]>([]);
  const [release, setRelease] = useState<Release | null>(null);
  const [error, setError] = useState('');

  // Réinitialisation à chaque ouverture
  useEffect(() => {
    if (!open) return;
    setError('');
    setGame(null);
    setRelease(null);
    setStep('search');
    const releaseId = editItem?.release.id ?? initialReleaseId;
    if (releaseId) {
      supabase.from('release').select(`${RELEASE_FIELDS}, game(id, title, slug)`).eq('id', releaseId).single()
        .then(({ data, error }) => {
          if (error || !data) return setError(tr("Cette version n'existe plus."));
          setRelease(data as unknown as Release);
          setStep('details');
        });
    }
  }, [open, editItem, initialReleaseId]);

  async function chooseGame(g: SearchResult) {
    setGame(g);
    // Avec les compilations rangées sous un autre jeu qui contiennent celui-ci
    const [{ data, error }, others] = await Promise.all([supabase.from('release').select(RELEASE_FIELDS).eq('game_id', g.id), compilationsContaining(g.id)]);
    if (error) return setError(errorMessage(error));
    // Console par console (PS1, puis PS2…), puis zone par zone, celle du visiteur d'abord
    const zoneRank = zoneOrderFrom(preferredZone());
    const list = [...(data as unknown as Release[]), ...others].sort((a, b) => (a.platform.launch_date ?? '').localeCompare(b.platform.launch_date ?? '')
      || zoneRank(a.zone) - zoneRank(b.zone) || a.id - b.id);
    setReleases(list);
    if (list.length === 1) {
      setRelease(list[0]);
      setStep('details');
    } else {
      setStep('release');
    }
  }

  const title = editItem ? tr('Modifier cet exemplaire') : tr('Ajouter un jeu à ma collection');
  // Jeu sorti sur plusieurs consoles : chaque version dit la sienne
  const multiPlatform = new Set(releases.map((r) => r.platform.id)).size > 1;

  return (
    <Dialog open={open} onClose={onClose} title={title}>
      {error && <p className="error">{error}</p>}

      {step === 'search' && !initialReleaseId && !editItem && (
        <>
          <GameSearch onSelect={chooseGame} autoFocus label={tr('Quel jeu veux-tu ajouter ?')} />
          <p className="muted small">
            {tr("Ton jeu n'est pas dans la base ? ")}<Link to="/proposer" onClick={onClose}>{tr('Propose-le')}</Link>.
          </p>
        </>
      )}

      {step === 'release' && game && (
        <>
          <p>{tr('Quelle version de ')}<strong>{game.title}</strong>{tr(' as-tu ?')}</p>
          <ul className="choice-list">
            {releases.map((r) => (
              <li key={r.id}>
                <button type="button" className="choice" onClick={() => { setRelease(r); setStep('details'); }}>
                  <Cover images={r.image} title={r.local_title} size="small" platform={r.platform.short_name} zone={r.zone} standIn={standInFor(r, releases.filter((x) => x.platform.id === r.platform.id))} />
                  <span>
                    <span className="choice-title">{r.local_title}</span>
                    <ReleaseSummary release={r} showPlatform={multiPlatform} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="muted small">
            {tr("Ta version n'est pas dans la liste ?")}{' '}
            <Link to={`/proposer?jeu=${game.id}`} onClick={onClose}>{tr('Propose cette version')}</Link>.
          </p>
          <button type="button" className="button" onClick={() => setStep('search')}>{tr('Retour')}</button>
        </>
      )}

      {step === 'details' && release && (
        <ItemForm release={release} item={editItem ?? null} onBack={editItem || initialReleaseId ? null : () => setStep(releases.length > 1 ? 'release' : 'search')}
          onSaved={(saved) => { onSaved(saved); onClose(); }}
          onRemoved={onRemoved && ((item) => { onRemoved(item); onClose(); })} />
      )}
    </Dialog>
  );
}

function ItemForm({ release, item, onBack, onSaved, onRemoved }: {
  release: Release; item: CollectionItem | null; onBack: (() => void) | null; onSaved: (saved: SavedItem) => void; onRemoved?: (item: CollectionItem) => void;
}) {
  const confirm = useConfirm();
  const [status, setStatus] = useState<ItemStatus>(item?.status ?? 'owned');
  const [condition, setCondition] = useState<ItemCondition | ''>(item?.condition ?? '');
  const [hasBox, setHasBox] = useState(item?.has_box ?? true);
  const [hasManual, setHasManual] = useState(item?.has_manual ?? true);
  const [hasMedia, setHasMedia] = useState(item?.has_media ?? true);
  const [price, setPrice] = useState(item?.purchase_price?.toString() ?? '');
  const [date, setDate] = useState(item?.purchase_date ?? '');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const [acquisition, setAcquisition] = useState<AcquisitionType | ''>(item?.acquisition ?? '');
  const [place, setPlace] = useState(item?.purchase_place ?? '');
  const [hasSpineCard, setHasSpineCard] = useState(item?.has_spine_card ?? false);
  const [today] = useState(() => new Date().toISOString().slice(0, 10)); // date d'achat : pas dans le futur
  const [tradeStatus, setTradeStatus] = useState<TradeStatus | ''>(item?.trade_status ?? '');
  const [location, setLocation] = useState(item?.storage_location ?? '');
  const [loanedTo, setLoanedTo] = useState(item?.loaned_to ?? '');
  const [extras, setExtras] = useState<Extra[]>(item?.extras ?? []);
  const [playStatus, setPlayStatus] = useState<PlayStatus | ''>(item?.play_status ?? '');
  const [priority, setPriority] = useState(item?.wanted_priority ? String(item.wanted_priority) : '');
  const [maxPrice, setMaxPrice] = useState(item?.max_price?.toString() ?? '');
  // Les rangements déjà utilisés, proposés en tapant (« Meuble salon », « Carton 3 »…)
  const [locations, setLocations] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    supabase.from('collection_item').select('storage_location').not('storage_location', 'is', null).limit(1000)
      .then(({ data }) => {
        if (active) setLocations([...new Set(((data ?? []) as { storage_location: string }[]).map((d) => d.storage_location))].sort((a, b) => a.localeCompare(b, 'fr')));
      });
    return () => { active = false; };
  }, []);
  const moreDetails = Boolean(item?.storage_location || item?.loaned_to || item?.extras?.length || item?.play_status);
  // La spine card (bande sur la tranche) n'existe que sur les boîtes japonaises
  // La spine card (bande cartonnée des boîtes japonaises) : jeux sur disque seulement
  const spineCard = release.zone === 'NTSC-J' && consoleHasSpineCard(release.platform.short_name);

  // Sous blister : forcément complet
  function chooseCondition(value: ItemCondition | '') {
    setCondition(value);
    if (value === 'sealed' || value === 'resealed') {
      setHasBox(true);
      setHasManual(true);
      setHasMedia(true);
    }
  }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // Repère pour le prix : ce que les membres ont payé pour cette version, dans cet état
  const prices = useReleasePrices(release.game_id);
  const category = priceCategory(condition, acquisition, hasBox, hasManual, hasMedia);
  const reference = prices.find((p) => p.release_id === release.id && p.category === category && p.median !== null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const priceValue = price.trim() === '' ? null : Number(price.replace(',', '.'));
    if (priceValue !== null && (Number.isNaN(priceValue) || priceValue < 0 || priceValue > 99999)) {
      return setError(tr('Prix invalide.'));
    }
    const maxValue = maxPrice.trim() === '' ? null : Number(maxPrice.replace(',', '.'));
    if (maxValue !== null && (Number.isNaN(maxValue) || maxValue < 0 || maxValue > 99999)) {
      return setError(tr('Prix maximum invalide.'));
    }
    setSaving(true);
    setError('');
    const owned = status === 'owned';
    const values = {
      release_id: release.id,
      status,
      condition: owned && condition ? condition : null,
      has_box: owned ? hasBox : null,
      has_manual: owned ? hasManual : null,
      has_media: owned ? hasMedia : null,
      purchase_price: owned ? priceValue : null,
      purchase_date: owned && date ? date : null,
      acquisition: owned && acquisition ? acquisition : null,
      purchase_place: owned && place.trim() ? place.trim() : null,
      has_spine_card: owned && spineCard ? hasSpineCard : null,
      trade_status: owned && tradeStatus ? tradeStatus : null,
      storage_location: owned && location.trim() ? location.trim().slice(0, 60) : null,
      loaned_to: owned && loanedTo.trim() ? loanedTo.trim().slice(0, 60) : null,
      extras: owned && extras.length ? extras : null,
      play_status: owned && playStatus ? playStatus : null,
      wanted_priority: !owned && priority ? Number(priority) : null,
      max_price: owned ? null : maxValue,
      notes: notes.trim() || null,
    };
    const { error } = item
      ? await supabase.from('collection_item').update(values).eq('id', item.id)
      : await supabase.from('collection_item').insert(values);
    setSaving(false);
    if (error) return setError(errorMessage(error));
    notifyCollectionChanged();
    onSaved({ releaseId: release.id, title: release.local_title, status, edited: Boolean(item), spineCard: owned && spineCard ? hasSpineCard : null });
  }

  // « Retirer » vit ici plutôt que sur chaque carte : une action destructrice, pas exposée
  // à côté de « Modifier » où un clic de travers suffisait
  async function remove(current: CollectionItem) {
    const owned = current.status === 'owned';
    if (!(await confirm({
      title: owned ? tr('Retirer de ma collection') : tr('Retirer de ma liste de recherche'),
      message: owned ? tr('Retirer « {0} » de ta collection ?', release.local_title) : tr('Retirer « {0} » de ta liste de recherche ?', release.local_title),
      confirmLabel: tr('Retirer'), danger: true,
    }))) return;
    setSaving(true);
    setError('');
    const { error } = await supabase.from('collection_item').delete().eq('id', current.id);
    setSaving(false);
    if (error) return setError(errorMessage(error));
    notifyCollectionChanged();
    onRemoved?.(current);
  }

  return (
    <form onSubmit={submit} className="form">
      <div className="chosen">
        <Cover images={release.image} title={release.local_title} size="small" platform={release.platform.short_name} zone={release.zone} />
        <span>
          <span className="choice-title">{release.local_title}</span>
          <ReleaseSummary release={release} showPlatform />
        </span>
      </div>

      <fieldset className="segmented">
        <legend className="field-label">{tr('Statut')}</legend>
        <label><input type="radio" name="status" checked={status === 'owned'} onChange={() => setStatus('owned')} />{tr(" Je l'ai")}</label>
        <label><input type="radio" name="status" checked={status === 'wanted'} onChange={() => setStatus('wanted')} />{tr(' Je le cherche')}</label>
      </fieldset>

      {status === 'owned' && (
        <>
          <PillChoice
            legend={tr('État')}
            name="condition"
            value={condition}
            options={CONDITIONS}
            onChange={(v) => chooseCondition(v as ItemCondition | '')}
            hint={CONDITIONS.find((c) => c.value === condition)?.hint}
          />
          <fieldset className="checks">
            <legend className="field-label">{tr('Contenu')}</legend>
            <label><input type="checkbox" checked={hasBox} onChange={(e) => setHasBox(e.target.checked)} />{tr(' Boîte')}</label>
            <label><input type="checkbox" checked={hasManual} onChange={(e) => setHasManual(e.target.checked)} />{tr(' Notice')}</label>
            <label><input type="checkbox" checked={hasMedia} onChange={(e) => setHasMedia(e.target.checked)} />{' '}{mediaName(release.platform.short_name)}</label>
            {spineCard && (
              <label title={tr('Bande cartonnée glissée sur la tranche des boîtes japonaises')}>
                <input type="checkbox" checked={hasSpineCard} onChange={(e) => setHasSpineCard(e.target.checked)} />{tr(' Spine card')}
              </label>
            )}
          </fieldset>
          <PillChoice legend={tr('Obtenu')} name="acquisition" value={acquisition} options={ACQUISITIONS} onChange={(v) => setAcquisition(v as AcquisitionType | '')} />
          <label className="field">
            <span className="field-label">{tr('Où ?')}</span>
            <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder={tr('Brocante, boutique, Leboncoin, eBay…')} maxLength={80} />
          </label>
          <div className="row">
            <label className="field">
              <span className="field-label">{tr("Prix d'achat (€)")}</span>
              <input type="text" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="15,00" maxLength={10} />
            </label>
            <label className="field">
              <span className="field-label">{tr("Date d'achat")}</span>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} max={today} />
            </label>
          </div>
          {reference && (
            <p className="hint price-reference">
              {tr('Prix médian payé par les membres pour cette version ({0}) : ', priceCategoryLabel(reference.category).toLowerCase())}
              <strong>{priceText(reference)}</strong>
            </p>
          )}
        </>
      )}

      {status === 'owned' && (
        <PillChoice legend={tr('Cet exemplaire')} name="trade" value={tradeStatus} options={TRADE_STATUSES} emptyLabel={tr('Je le garde')}
          onChange={(v) => setTradeStatus(v as TradeStatus | '')} />
      )}

      {/* Pour les grosses collections : repliés tant qu'ils ne servent pas */}
      {status === 'owned' && (
        <details className="item-more" open={moreDetails}>
          <summary>{tr('Rangement, prêt, contenu en plus, progression')}</summary>
          <div className="row">
            <label className="field">
              <span className="field-label">{tr('Rangé où ?')}</span>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={tr('Meuble salon, carton 3…')} maxLength={60} list="item-locations" />
              <datalist id="item-locations">{locations.map((l) => <option key={l} value={l} />)}</datalist>
            </label>
            <label className="field">
              <span className="field-label">{tr('Prêté à')}</span>
              <input value={loanedTo} onChange={(e) => setLoanedTo(e.target.value)} placeholder={tr('Personne')} maxLength={60} />
            </label>
          </div>
          <fieldset className="checks">
            <legend className="field-label">{tr('En plus dans la boîte')}</legend>
            {EXTRAS.map((x) => (
              <label key={x.value}>
                <input type="checkbox" checked={extras.includes(x.value)}
                  onChange={(e) => setExtras((all) => (e.target.checked ? [...all, x.value] : all.filter((v) => v !== x.value)))} />{' '}{x.label}
              </label>
            ))}
          </fieldset>
          <PillChoice legend={tr('Progression')} name="play" value={playStatus} options={PLAY_STATUSES} onChange={(v) => setPlayStatus(v as PlayStatus | '')} />
        </details>
      )}

      {/* Jeu recherché : sa priorité, et le prix au-delà duquel on ne l'achète pas */}
      {status === 'wanted' && (
        <div className="row">
          <PillChoice legend={tr('Priorité')} name="priority" value={priority} options={PRIORITIES} onChange={setPriority} />
          <label className="field">
            <span className="field-label">{tr('Prix maximum (€)')}</span>
            <input type="text" inputMode="decimal" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="30,00" maxLength={10} />
          </label>
        </div>
      )}

      <label className="field">
        <span className="field-label">{tr('Notes personnelles')}</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} />
      </label>

      {error && <p className="error">{error}</p>}
      <div className="actions">
        {onBack && <button type="button" className="button" onClick={onBack}>{tr('Retour')}</button>}
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? tr('Sauvegarde en cours… Ne retirez pas la carte mémoire') : item ? tr('Enregistrer') : tr('Ajouter à ma collection')}
        </button>
        {item && onRemoved && (
          <button type="button" className="link-button danger item-remove" onClick={() => remove(item)} disabled={saving}>
            {item.status === 'owned' ? tr('Retirer de ma collection') : tr('Retirer de ma liste de recherche')}
          </button>
        )}
      </div>
    </form>
  );
}

// Choix unique en pastilles (plus lisible qu'une liste déroulante) ; « Non précisé » en dernier
function PillChoice({ legend, name, value, options, onChange, hint, emptyLabel = 'Non précisé' }: {
  legend: string;
  name: string;
  value: string;
  options: { value: string; label: string; hint?: string }[];
  onChange: (value: string) => void;
  hint?: string;
  emptyLabel?: string;
}) {
  const all = [...options, { value: '', label: emptyLabel, hint: undefined }];
  // « Je le garde » se place en premier : c'est le cas habituel
  if (emptyLabel !== 'Non précisé') all.unshift(all.pop()!);
  return (
    <fieldset className="pill-choice">
      <legend className="field-label">{legend}</legend>
      <div className="pills">
        {all.map((o) => (
          <label key={o.value || 'none'} className={value === o.value ? 'pill active' : 'pill'} title={o.hint}>
            <input type="radio" name={name} className="sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.label}
          </label>
        ))}
      </div>
      {hint && <span className="hint">{hint}</span>}
    </fieldset>
  );
}
