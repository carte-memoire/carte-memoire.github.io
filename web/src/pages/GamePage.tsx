import { Fragment, lazy, Suspense, useEffect, useEffectEvent, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { coverUrl, supabase } from '../lib/supabase';
import { discImages } from '../lib/imagePaths';
import { submissionStatus } from '../lib/submissions';
import { errorMessage } from '../lib/errors';
import { Dialog } from '../components/Dialog';
import { GAME_FIELDS } from '../lib/queries';
import {
  boxRegionName, conditionLabel, countryName, editionClass, editionLabel, gamePath, tradeStatusLabel, familyLabel, formatDate, languagesLong, languagesShort, pickSummary, languageRank, zoneLabel, zoneOrderFrom, genreName, genresBesideFamilies, regionName,
} from '../lib/format';
import { ALL_LANGUAGES, preferredZone, rememberedLanguage, rememberedPlatform } from '../lib/preferences';
import { describeSpecs } from '../lib/specs';
import { compilationLists, compilationsContaining, type CompilationGame } from '../lib/compilations';
import type { Game, ItemCondition, ItemStatus, Release, TradeStatus } from '../lib/types';

// Un exemplaire proposé par un membre (public.trade_offers : collections publiques)
interface TradeOffer {
  release_id: number; member: string; is_me: boolean; trade_status: TradeStatus;
  condition: ItemCondition | null; has_box: boolean | null; has_manual: boolean | null; has_media: boolean | null;
}
import { useAuth } from '../auth/AuthContext';
import { AddToCollection, savedText } from '../components/AddToCollection';
import { Cover } from '../components/Cover';
import { Disc, hasDisc, type DiscLabel } from '../components/Disc';
import { CaseOpening, hasCase, type Opening } from '../components/CaseOpening';
import { ImageZoom } from '../components/ImageZoom';
import { CaseViewer, type Pulled } from '../components/CaseViewer';
import { spineKind } from '../components/Spine';
import { ReportDialog } from '../components/ReportDialog';
import { GameSkeleton } from '../components/Skeleton';
import { PriceSummary } from '../components/PriceSummary';
import { contentsLabel } from '../components/TradeMatches';
import { saleSearches } from '../lib/market';
// Caméra, recadrage, liaison avec le téléphone : chargés seulement à l'ouverture de la fenêtre
const CoverProposal = lazy(() => loadOrReload(() => import('../components/CoverProposal')).then((m) => ({ default: m.CoverProposal })));
import type { CoverSide } from '../components/CoverProposal';
const SuggestCorrection = lazy(() => loadOrReload(() => import('../components/SuggestCorrection')).then((m) => ({ default: m.SuggestCorrection })));
import { useReleasePrices } from '../lib/prices';
import { useToast } from '../components/Toast';
import { notifyCollectionChanged } from '../lib/trophies';
import { standInFor } from '../lib/images';
import { formatBarcode, normalizeBarcode } from '../lib/barcode';
import { lang, tr } from '../lib/i18n';
import { loadOrReload } from '../lib/reload';
import { usePageTitle } from '../lib/title';
import { VOYAGE, type Voyage } from '../lib/voyage';
import { collectionTarget, flyToCollection } from '../lib/fly';
import { isMultitapPack } from '../lib/cases';
import { prefersReducedMotion } from '../lib/motion';

// Page publiée de la fiche (scripts/prerender.mjs) : elle contient les données du jeu. La
// fiche s'affiche aussitôt, sans attendre la base, et même si la base ne répond pas : c'est
// ce que lisent les robots des moteurs de recherche. Elle est relue ensuite.
function publishedGame(address: string | null): Game | null {
  if (!address) return null;
  try {
    const data = JSON.parse(document.getElementById('fiche-jeu')?.textContent ?? 'null') as Game | null;
    return data?.slug === address ? data : null;
  } catch {
    return null;
  }
}

export function GamePage() {
  const { id, console: consoleName, slug } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  // Jaquette cliquée sur le mur de l'accueil (lib/voyage.ts) : affichée tout de suite
  const voyage = (location.state as { voyage?: Voyage } | null)?.voyage;
  const { session, needsMfa, isModerator } = useAuth();
  // Adresse lisible (ps1/final-fantasy-vii) : le jeu est retrouvé par la base, y compris
  // sous une ancienne adresse (titre corrigé, fiches fusionnées). Ancienne forme : /jeu/36-…
  const address = consoleName && slug ? `${consoleName}/${slug}`.toLowerCase() : null;
  const [game, setGame] = useState<Game | null>(() => publishedGame(address));
  const [found, setFound] = useState<{ address: string; id: number | null } | null>(null);
  // undefined : adresse en cours de recherche ; null ou NaN : aucun jeu
  const gameId = !address ? Number.parseInt(id ?? '', 10)
    : game?.slug === address ? game.id
    : found?.address === address ? found.id : undefined;
  // error : la base ne répond pas (ce n'est pas un jeu introuvable) ; retry relance la lecture
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>(() => (game ? 'ok' : 'loading'));
  const [retry, setRetry] = useState(0);
  const [proposeSummary, setProposeSummary] = useState(false);
  const [reporting, setReporting] = useState(false);
  // Résumé replié sur quelques lignes : les versions, l'essentiel, restent proches
  const [summaryOpen, setSummaryOpen] = useState(false);
  // Pays du studio (champ calculé par la base), lu à part : la fiche s'affiche même sans lui
  const [origin, setOrigin] = useState<string | null>(null);
  // Mes exemplaires des versions de ce jeu (possédés ou recherchés)
  const [mine, setMine] = useState<{ id: number; release_id: number; status: ItemStatus }[]>([]);
  const [mineVersion, setMineVersion] = useState(0);
  // Compilations parmi les versions : leurs jeux, dans l'ordre de la boîte
  const [compilations, setCompilations] = useState<Map<number, CompilationGame[]>>(new Map());
  const [adding, setAdding] = useState<number | null>(null);
  // Version dont on propose la jaquette (fenêtre ouverte)
  // Version dont on propose la jaquette (recto) ou le verso
  const [coverFor, setCoverFor] = useState<{ release: Release; side: CoverSide } | null>(null);
  const [opening, setOpening] = useState<Opening | null>(null);
  // Boîtier montré en 3D, fermé, au clic sur une jaquette
  const [viewing, setViewing] = useState<Pulled | null>(null);
  // Un disque d'un jeu sur plusieurs CD, en grand
  const [zoomDisc, setZoomDisc] = useState<{ src: string; alt: string } | null>(null);
  // « Suggérer une correction » : ouverte sur le jeu (null) ou sur une version
  const [correcting, setCorrecting] = useState<{ releaseId: number | null } | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [actionError, setActionError] = useState('');
  const { toast, show: showToast } = useToast();
  // Dernière version ajoutée (son badge « dans ta collection » s'anime) et dernière recherchée (son cœur)
  const [justAdded, setJustAdded] = useState<number | null>(null);
  const [justWanted, setJustWanted] = useState<number | null>(null);
  const userId = session?.user.id ?? null;
  const canTick = Boolean(session) && !needsMfa;
  // Arrivée par un scan : ?version=… (la version trouvée) ou ?code=… (code inconnu à associer)
  const [params, setParams] = useSearchParams();
  const focusId = Number.parseInt(params.get('version') ?? '', 10) || null;
  const scanned = normalizeBarcode(params.get('code') ?? '');
  const [barcodes, setBarcodes] = useState<{ barcode: string; release_id: number }[]>([]);
  const [barcodesVersion, setBarcodesVersion] = useState(0);
  const [thanks, setThanks] = useState('');
  // Combien de membres possèdent ou recherchent le jeu (totaux seulement)
  const [offers, setOffers] = useState<TradeOffer[]>([]);
  const [popularity, setPopularity] = useState<{ release_id: number | null; owners: number; seekers: number }[]>([]);
  const here = location.pathname + location.search;
  // Prix médian payé par les membres, version par version (relu après un ajout)
  const prices = useReleasePrices(Number.isInteger(gameId) ? gameId! : null, mineVersion);

  useEffect(() => {
    if (!address || game?.slug === address || found?.address === address) return;
    let active = true;
    supabase.rpc('game_id_by_slug', { path: address }).then(({ data, error }) => {
      if (!active) return;
      if (error) return setState('error');
      setFound({ address, id: data as number | null });
    });
    return () => { active = false; };
  }, [address, game, found, retry]);

  // Base injoignable : la fiche déjà affichée (celle de la page publiée) reste à l'écran
  const loadFailed = useEffectEvent((id: number) => setState(game?.id === id ? 'ok' : 'error'));
  useEffect(() => {
    if (gameId === undefined) return;
    if (gameId === null || !Number.isInteger(gameId)) return setState('missing');
    // Passage rapide d'un jeu à l'autre : la réponse d'un jeu quitté est ignorée
    let active = true;
    // Avec les compilations rangées sous un autre jeu qui contiennent celui-ci
    Promise.all([supabase.from('game').select(GAME_FIELDS).eq('id', gameId).maybeSingle(), compilationsContaining(gameId)])
      .then(([{ data, error }, others]) => {
        if (!active) return;
        if (error) return loadFailed(gameId);
        if (!data) return setState('missing');
        const loaded = data as unknown as Game;
        setGame({ ...loaded, release: [...loaded.release, ...others] });
        setState('ok');
      });
    supabase.from('game').select('origin').eq('id', gameId).maybeSingle()
      .then(({ data }) => { if (active) setOrigin((data as { origin: string | null } | null)?.origin ?? null); });
    return () => { active = false; };
  }, [gameId, retry]);

  // Adresse à jour dans la barre d'adresse : /jeu/ps1/final-fantasy-vii (sans nouvelle
  // entrée dans l'historique du navigateur ; ?version=… et #… sont gardés)
  useEffect(() => {
    if (!game?.slug || game.id !== gameId) return;
    const canonical = `/jeu/${game.slug}`;
    if (location.pathname !== canonical) {
      navigate(`${canonical}${location.search}${location.hash}`, { replace: true, state: { correctedFrom: location.pathname } });
    }
  }, [game, gameId, location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    const ids = game?.release.map((r) => r.id) ?? [];
    if (!userId || ids.length === 0) return setMine([]);
    let active = true;
    supabase.from('collection_item').select('id, release_id, status').eq('profile_id', userId).in('release_id', ids)
      .then(({ data }) => { if (active) setMine((data as typeof mine | null) ?? []); });
    return () => { active = false; };
  }, [game, userId, mineVersion]);

  useEffect(() => {
    let active = true;
    compilationLists(game?.release.map((r) => r.id) ?? []).then((lists) => { if (active) setCompilations(lists); });
    return () => { active = false; };
  }, [game]);

  // Codes-barres connus des versions (absents tant que la base n'est pas à jour : on s'en passe)
  useEffect(() => {
    const ids = game?.release.map((r) => r.id) ?? [];
    if (ids.length === 0) return;
    let active = true;
    supabase.from('release_barcode').select('barcode, release_id').in('release_id', ids).order('barcode')
      .then(({ data, error }) => { if (active && !error) setBarcodes((data as typeof barcodes | null) ?? []); });
    return () => { active = false; };
  }, [game, barcodesVersion]);

  // Les exemplaires que des membres proposent à l'échange ou à la vente (collections
  // publiques ; absents tant que la base n'est pas à jour : on s'en passe)
  useEffect(() => {
    if (!game) return;
    let active = true;
    supabase.rpc('trade_offers', { p_game: game.id })
      .then(({ data, error }) => { if (active) setOffers(error ? [] : ((data as TradeOffer[] | null) ?? [])); });
    return () => { active = false; };
  }, [game, mineVersion]);

  useEffect(() => {
    if (!game) return;
    let active = true;
    supabase.rpc('game_popularity', { target_game: game.id })
      .then(({ data, error }) => { if (active && !error) setPopularity((data as typeof popularity | null) ?? []); });
    return () => { active = false; };
  }, [game, mineVersion]);

  // Titre de l'onglet, le même que la page écrite pour les moteurs de recherche
  // (scripts/prerender.mjs) : Google lit la page une fois le site chargé
  const platformNames = [...new Map((game?.release ?? []).map((r) => [r.platform.short_name, r.platform.name ?? r.platform.short_name])).entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })).map(([, name]) => name).join(', ');
  usePageTitle(state === 'missing' ? tr('Jeu introuvable') : state === 'error' ? tr('Fiche indisponible pour le moment')
    : game ? tr('{0} ({1}) : versions et collection', game.title, platformNames || 'PlayStation') : null);

  // La version scannée : on l'amène à l'écran
  useEffect(() => {
    if (state !== 'ok' || !focusId) return;
    const timer = setTimeout(() => document.getElementById(`version-${focusId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
    return () => clearTimeout(timer);
  }, [state, focusId]);

  if (state === 'loading') return <GameSkeleton voyage={voyage} />;
  if (state === 'error') {
    return (
      <section className="panel">
        <h1>{tr('Fiche indisponible pour le moment')}</h1>
        <p>{tr('La base de données ne répond pas : vérifie ta connexion internet, puis réessaie.')}</p>
        <button type="button" className="button" onClick={() => { setState('loading'); setRetry((n) => n + 1); }}>
          {tr('Réessayer')}
        </button>
      </section>
    );
  }
  if (state === 'missing' || !game) return <section className="panel"><h1>{tr('Jeu introuvable')}</h1><Link to="/"><span aria-hidden="true">← </span>{tr('Retour à la recherche')}</Link></section>;

  // La zone du visiteur d'abord, puis Japon, Amérique, Europe ; dans chaque zone, la standard
  // d'abord, puis la langue choisie dans le catalogue
  const language = rememberedLanguage();
  const myZone = preferredZone();
  const zoneRank = zoneOrderFrom(myZone);
  const byLanguage = (r: Release) => (language === ALL_LANGUAGES ? 0 : languageRank({ ...r, box_country: r.box_region?.code }, language));
  const releases = [...game.release].sort((a, b) => zoneRank(a.zone) - zoneRank(b.zone)
    || Number(b.edition_type === 'standard') - Number(a.edition_type === 'standard')
    || byLanguage(b) - byLanguage(a) || a.id - b.id);
  const copies = (r: Release) => mine.filter((m) => m.release_id === r.id && m.status === 'owned').length;
  const wantedItem = (r: Release) => mine.find((m) => m.release_id === r.id && m.status === 'wanted');
  const focused = releases.find((r) => r.id === focusId) ?? null;
  const gameStats = popularity.find((p) => p.release_id === null);
  const statsOf = (r: Release) => popularity.find((p) => p.release_id === r.id);
  const codesOf = (r: Release) => barcodes.filter((b) => b.release_id === r.id).map((b) => b.barcode);
  const pricesOf = (r: Release) => prices.filter((p) => p.release_id === r.id);
  const offersOf = (r: Release) => offers.filter((o) => o.release_id === r.id);
  // Un jeu sorti sur plusieurs consoles (PS1 et PS2…) : ses versions console par console,
  // celle choisie dans le catalogue d'abord, puis par date de lancement
  const preferredPlatform = rememberedPlatform();
  const platforms = [...new Map(releases.map((r) => [r.platform.id, r.platform])).values()]
    .sort((a, b) => Number(b.short_name === preferredPlatform) - Number(a.short_name === preferredPlatform)
      || (a.launch_date ?? '').localeCompare(b.launch_date ?? '') || a.id - b.id);
  const byPlatform = platforms.map((p) => ({ platform: p, releases: releases.filter((r) => r.platform.id === p.id) }));
  // La cote du marché : une même recherche (même zone, même site, même titre et édition) ne
  // s'affiche qu'une fois, sur la première version qui l'a. Final Fantasy VII : les boîtes
  // française, espagnole, allemande… donnent la même recherche sur eBay France, une seule suffit.
  const marketShown = new Set<string>();
  const marketOf = new Map(byPlatform.flatMap(({ releases: list }) => list).map((r) => {
    const fresh = saleSearches(r, game?.title ?? '').filter((s) => !marketShown.has(`${r.zone}|${s.url}`));
    fresh.forEach((s) => marketShown.add(`${r.zone}|${s.url}`));
    return [r.id, fresh] as const;
  }));
  // Jaquette provisoire : empruntée à une version de la même console seulement (une boîte
  // PS1 n'aide pas à reconnaître la version PS2)
  const samePlatform = (r: Release) => releases.filter((x) => x.platform.id === r.platform.id);
  const ownReleases = releases.filter((r) => r.game_id === game.id);
  const heroPool = (byPlatform[0]?.releases ?? releases).filter((r) => r.game_id === game.id);
  // Arrivée depuis le mur de l'accueil : la jaquette cliquée reste celle de la fiche
  // (une version qui n'a qu'un verso, une tranche ou un disque ne compte pas : il faut le recto)
  const hasFront = (r: Release) => r.image.some((i) => i.type === 'front');
  const heroRelease = (voyage ? releases.find((r) => r.id === voyage.releaseId && hasFront(r)) : undefined)
    ?? heroPool.find((r) => r.zone === myZone && hasFront(r)) ?? heroPool.find(hasFront)
    ?? ownReleases.find(hasFront);
  const heroImages = heroRelease?.image ?? [];
  // Aucune version n'a sa jaquette : la seule version, on la propose tout de suite ; s'il y en
  // a plusieurs, on descend vers la liste, où chacune a son emplacement « Proposer ma photo »
  const heroPropose = heroRelease || releases.length === 0 ? undefined
    : releases.length === 1 ? () => proposeCover(releases[0])
      : () => document.getElementById(`console-${byPlatform[0].platform.short_name}`)?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
  // Le disque sort de derrière la jaquette (seulement si le boîtier a sa jaquette) ; son
  // étiquette reprend la version affichée : titre, code produit, région, éditeur, année
  const heroPlatform = heroRelease?.platform.short_name ?? byPlatform[0]?.platform.short_name;
  const heroHasDisc = hasDisc(heroPlatform) && heroImages.some((i) => i.type === 'front');
  // index : le disque (0 = le premier), pour un jeu sur plusieurs CD ; son image est la vraie,
  // si ScreenScraper l'a, sinon l'étiquette dessinée
  const discLabelOf = (r: Release, index = 0): DiscLabel => ({
    title: r.local_title,
    code: r.product_code,
    zone: r.zone,
    publisher: ((c) => (c ? c.era_name ?? c.company.name : null))(r.release_company.find((c) => c.role === 'publisher') ?? r.release_company[0]),
    year: (r.release_region.map((x) => x.release_date).filter(Boolean).sort()[0] ?? game.first_release_date ?? '').slice(0, 4) || null,
    art: ((front) => (front ? coverUrl(front.path) : null))(r.image.find((i) => i.type === 'front')),
    photo: ((disc) => (disc ? coverUrl(disc.path) : null))(discImages(r.image)[index]),
  });
  const discLabel = heroRelease ? discLabelOf(heroRelease) : null;

  // Clic sur la jaquette d'une version : son boîtier, fermé, en 3D (consoles dont le boîtier
  // est dessiné ; sinon la jaquette s'agrandit comme avant)
  const caseOf = (r: Release): ((cover: HTMLElement) => void) | undefined => {
    const front = r.image.find((i) => i.type === 'front');
    if (!front || !spineKind(r.platform.short_name)) return undefined;
    const back = r.image.find((i) => i.type === 'back');
    const spine = r.image.find((i) => i.type === 'spine');
    return (cover) => setViewing({
      from: cover.getBoundingClientRect(), fromCover: true, release: r, src: coverUrl(front.path), backSrc: back ? coverUrl(back.path) : null,
      spineSrc: spine ? coverUrl(spine.path) : null,
      meta: [r.platform.name ?? r.platform.short_name, zoneLabel(r.zone), editionLabel(r)].filter(Boolean).join(' · '),
    });
  };

  // Version ajoutée à la collection : son boîtier arrive, s'ouvre, son CD s'y range, puis il part
  // vers « Ma collection » (CaseOpening) ; sans disque dessiné, pack en carton, ou mise en
  // recherche, c'est la jaquette qui s'envole
  function celebrate(releaseId: number, owned: boolean, spineCard?: boolean | null) {
    const image = document.querySelector<HTMLImageElement>(`#version-${releaseId} .cover img`);
    const release = releases.find((r) => r.id === releaseId);
    if (owned && image && release && hasCase(release.platform.short_name) && !isMultitapPack(release.platform.short_name, release.edition_type, release.edition_name)
      && !prefersReducedMotion() && collectionTarget()) {
      const front = release.image.find((i) => i.type === 'front');
      const spine = release.image.find((i) => i.type === 'spine');
      setOpening({
        platform: release.platform.short_name, zone: release.zone, release, spineCard,
        src: front ? coverUrl(front.path) : image.currentSrc || image.src, spineSrc: spine ? coverUrl(spine.path) : null,
        // Tous ses disques (5 au plus), qui se rangent l'un après l'autre
        discs: Array.from({ length: Math.min(5, Math.max(1, release.media_count ?? 1, discImages(release.image).length)) }, (_, i) => discLabelOf(release, i)),
      });
    } else {
      flyToCollection(image);
    }
  }
  // Genres (avec leurs familles, cliquables vers le catalogue) et thèmes (sans famille)
  const genres = game.game_genre.map((g) => g.genre).filter((g) => g.families.length > 0);
  const themes = game.game_genre.map((g) => g.genre).filter((g) => g.families.length === 0);
  const summary = pickSummary(game, lang);
  const families = [...new Set(genres.flatMap((g) => g.families))];

  // Ajout sur place (fenêtre de l'exemplaire), sans quitter la fiche
  function addToCollection(release: Release) {
    if (!session) return navigate(`/connexion?next=${encodeURIComponent(here)}`);
    if (needsMfa) return navigate(`/connexion/verification?next=${encodeURIComponent(here)}`);
    setAdding(release.id);
  }

  // Proposer une jaquette : réservé aux membres connectés
  function suggestCorrection(releaseId: number | null) {
    if (!session) return navigate(`/connexion?next=${encodeURIComponent(here)}`);
    if (needsMfa) return navigate(`/connexion/verification?next=${encodeURIComponent(here)}`);
    setCorrecting({ releaseId });
  }

  function proposeCover(release: Release, side: CoverSide = 'front') {
    if (!session) return navigate(`/connexion?next=${encodeURIComponent(here)}`);
    if (needsMfa) return navigate(`/connexion/verification?next=${encodeURIComponent(here)}`);
    setCoverFor({ release, side });
  }
  const backLabel = (r: Release) => (r.image.some((i) => i.type === 'back')
    ? (isModerator ? tr('Remplacer le verso') : tr('Proposer un meilleur verso'))
    : (isModerator ? tr('Ajouter le verso') : tr('Proposer le verso')));
  const spineLabel = (r: Release) => (r.image.some((i) => i.type === 'spine')
    ? (isModerator ? tr('Remplacer la tranche') : tr('Proposer une meilleure tranche'))
    : (isModerator ? tr('Ajouter la tranche') : tr('Proposer la tranche')));

  // « C'est ma version » : le code scanné est associé à cette version, pour tout le monde
  async function associate(release: Release) {
    if (!scanned) return;
    if (!session) return navigate(`/connexion?next=${encodeURIComponent(here)}`);
    if (needsMfa) return navigate(`/connexion/verification?next=${encodeURIComponent(here)}`);
    setBusy(release.id);
    setActionError('');
    const { error } = await supabase.rpc('add_release_barcode', { target_release: release.id, code: scanned });
    setBusy(null);
    if (error) return setActionError(errorMessage(error));
    setThanks(tr('Merci ! Le code {0} mène maintenant directement à cette version, pour tous les collectionneurs.', formatBarcode(scanned)));
    setBarcodesVersion((v) => v + 1);
    notifyCollectionChanged();
    setParams({ version: String(release.id) }, { replace: true });
  }

  // Code-barres faux : un modérateur le retire (l'historique garde la trace)
  async function removeBarcode(release: Release, barcode: string) {
    const { error } = await supabase.from('release_barcode').delete().eq('release_id', release.id).eq('barcode', barcode);
    if (error) return setActionError(errorMessage(error));
    setBarcodesVersion((v) => v + 1);
  }

  async function toggleWanted(release: Release) {
    setBusy(release.id);
    setActionError('');
    const item = wantedItem(release);
    const { error } = item
      ? await supabase.from('collection_item').delete().eq('id', item.id)
      : await supabase.from('collection_item').insert({ release_id: release.id, status: 'wanted' });
    setBusy(null);
    if (error) return setActionError(errorMessage(error));
    setJustWanted(item ? null : release.id);
    if (!item) flyToCollection(document.querySelector(`#version-${release.id} .cover img`));
    setMineVersion((v) => v + 1);
    notifyCollectionChanged();
  }

  return (
    <article className="game">
      <header className="game-head panel">
        <div className={`game-cover${voyage ? ' voyage-target' : ''}${heroHasDisc ? ' has-disc' : ''}`} style={voyage ? { viewTransitionName: VOYAGE } : undefined}>
          {heroHasDisc && <Disc platform={heroPlatform} label={discLabel} />}
          <Cover images={heroImages} title={game.title} size="large" platform={heroPlatform} zone={heroRelease?.zone} zoomable onOpen={heroRelease ? caseOf(heroRelease) : undefined} onPropose={heroPropose} />
        </div>
        <div className="game-info">
          <h1>{game.title}</h1>
          <dl className="facts">
            {game.first_release_date && (<><dt>{tr('Première sortie')}</dt><dd>{formatDate(game.first_release_date, game.first_release_precision)}</dd></>)}
            {platforms.length > 1 && (
              <>
                <dt>{tr('Consoles')}</dt>
                <dd>
                  {platforms.map((p, i) => (
                    <Fragment key={p.id}>
                      {i > 0 && ', '}
                      <a href={`#console-${p.short_name}`}>{p.name ?? p.short_name}</a>
                    </Fragment>
                  ))}
                </dd>
              </>
            )}
            {game.game_developer.length > 0 && (
              <><dt>{tr('Développement')}</dt><dd><StudioLinks companies={game.game_developer.map((d) => ({ id: d.company.id, name: d.studio_era_name ?? d.company.name, current: d.company.name }))} /></dd></>
            )}
            {game.game_series.length > 0 && (
              <>
                <dt>{tr('Série')}</dt>
                <dd>
                  {game.game_series.map((g, i) => (
                    <Fragment key={g.series.id}>
                      {i > 0 && ', '}
                      <Link to={`/catalogue?serie=${g.series.id}`} title={tr('Tous les jeux de la série {0}', g.series.name)}>{g.series.name}</Link>
                    </Fragment>
                  ))}
                </dd>
              </>
            )}
            {gameStats && gameStats.owners + gameStats.seekers > 0 && (
              <>
                <dt>{tr('Collectionneurs')}</dt>
                <dd>{popularityText(gameStats.owners, gameStats.seekers)}</dd>
              </>
            )}
            {origin && (
              <>
                <dt>{tr('Origine')}</dt>
                <dd>
                  {countryName(origin)}
                  {origin === 'JP' && families.includes('rpg') && (
                    <> <Link to="/catalogue?genre=rpg&origine=japon" className="badge badge-family">{tr('JRPG')}</Link></>
                  )}
                </dd>
              </>
            )}
            {families.length > 0 && (
              <>
                <dt>{tr('Genre')}</dt>
                <dd>
                  <span className="family-tags">
                    {families.map((f) => <Link key={f} to={`/catalogue?genre=${f}`} className="badge badge-family">{familyLabel(f)}</Link>)}
                  </span>
                  {genresBesideFamilies(genres).length > 0 && <span className="muted small"> {genresBesideFamilies(genres).join(', ')}</span>}
                </dd>
              </>
            )}
            {themes.length > 0 && (<><dt>{tr('Thèmes')}</dt><dd>{themes.map((g) => genreName(g.name)).join(', ')}</dd></>)}
          </dl>
          {summary && (
            <div className="summary-block">
              <p className={summaryOpen || summary.text.length < 320 ? 'summary' : 'summary is-clamped'} lang={summary.lang !== lang ? summary.lang : undefined}>{summary.text}</p>
              {summary.text.length >= 320 && (
                <button type="button" className="link-button small" aria-expanded={summaryOpen} onClick={() => setSummaryOpen((v) => !v)}>
                  {summaryOpen ? tr('Réduire') : tr('Lire la suite')}
                </button>
              )}
              {summary.lang !== lang && (
                <p className="summary-source">{summary.lang === 'en' ? tr("Résumé en anglais : ce jeu n'a pas encore de résumé en français.") : tr("Résumé en français : ce jeu n'a pas encore de résumé en anglais.")}</p>
              )}
              {summary.source && (
                <p className="summary-source">
                  {tr('Résumé extrait de Wikipédia (licence')}{' '}
                  <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">{tr('CC BY-SA 4.0')}</a>)
                  {' · '}
                  <a href={summary.source} target="_blank" rel="noopener noreferrer">{tr("lire l'article")}</a>
                </p>
              )}
            </div>
          )}
          {isModerator && (
            <div className="actions">
              <Link to={`/jeu/${game.id}/modifier`} className="button button-primary">{tr('Modifier ce jeu')}</Link>
            </div>
          )}
          <SummaryProposal open={proposeSummary} onClose={() => setProposeSummary(false)} game={game} onApplied={() => setRetry((n) => n + 1)} />
          <ReportDialog open={reporting} onClose={() => setReporting(false)} game={game} />
          <AddToCollection open={adding !== null} initialReleaseId={adding} onClose={() => setAdding(null)} onSaved={(saved) => {
            showToast({ text: savedText(saved), saved: true });
            // La fenêtre se ferme, puis la jaquette de la version part vers « Ma collection »
            window.setTimeout(() => celebrate(saved.releaseId, saved.status === 'owned', saved.spineCard), 120);
            if (saved.status === 'owned') setJustAdded(saved.releaseId);
            else setJustWanted(saved.releaseId);
            setMineVersion((v) => v + 1);
          }} />
        </div>
      </header>

      {scanned && (
        <p className="notice scan-banner" aria-live="polite">
          <strong>{tr('Code-barres ')}{formatBarcode(scanned)}</strong>{tr(" : quelle version as-tu en main ? Touche « C'est ma version » sur la bonne fiche ci-dessous")}{session ? '' : tr(' (après connexion)')}{tr('. Le prochain qui scannera ce code tombera directement dessus.')}
        </p>
      )}
      {thanks && <p className="success" role="status">{thanks}</p>}
      {focused && !scanned && (
        <div className="panel scan-banner scan-found">
          <p>
            <strong>{tr('Ta version :')}</strong> {focused.local_title} · {zoneLabel(focused.zone)} · {editionLabel(focused)}
            {focused.languages.length > 0 && ` · ${languagesLong(focused.languages)}`}
          </p>
          <div className="actions">
            {copies(focused) > 0
              ? <span className={focused.id === justAdded ? 'badge badge-owned just-added' : 'badge badge-owned'}>{tr('✓ Déjà dans ta collection')}{copies(focused) > 1 ? tr(' (×{0})', copies(focused)) : ''}</span>
              : <button type="button" className="button button-primary" onClick={() => addToCollection(focused)}>{tr('Ajouter à ma collection')}</button>}
            <button type="button" className="link-button small" onClick={() => { setThanks(''); setParams({}, { replace: true }); }}>{tr('Voir toutes les versions')}</button>
          </div>
        </div>
      )}

      {actionError && <p className="error">{actionError}</p>}
      {byPlatform.map(({ platform, releases: list }) => (
        <Fragment key={platform.id}>
          <h2 id={`console-${platform.short_name}`}>
            {byPlatform.length > 1 ? `${platform.name ?? platform.short_name} (${list.length})` : <>{tr('Versions (')}{list.length})</>}
          </h2>
          <ul className="release-list">
            {list.map((r) => (
              <li key={r.id} id={`version-${r.id}`} className={r.id === focusId ? 'release-card panel is-focused' : 'release-card panel'}>
                <Cover images={r.image} title={r.local_title} size="medium" platform={r.platform.short_name} zone={r.zone} standIn={standInFor(r, samePlatform(r))} zoomable onOpen={caseOf(r)} onPropose={() => proposeCover(r)} />
                <div className="release-body">
                  <h3>{r.local_title}</h3>
                  <p className="release-badges">
                    <span className={`badge badge-zone badge-${(r.zone ?? 'unknown').toLowerCase()}`}>{zoneLabel(r.zone)}</span>
                    {countryOf(r) && <span className="badge">{countryOf(r)}</span>}
                    <span className={`badge ${editionClass(r)}`}>{editionLabel(r)}</span>
                    {r.box_region && <span className="badge badge-language" title={tr('Boîte imprimée pour ce pays')}>{tr('Boîte : ')}{boxRegionName(r.box_region.code)}</span>}
                    {r.languages.length > 0 && (
                      <span className="badge badge-language" title={languagesLong(r.languages)}>
                        {r.languages.length === 1 ? languagesLong(r.languages) : languagesShort(r.languages)}
                      </span>
                    )}
                    {!r.product_code && <span className="badge badge-todo">{tr('À compléter')}</span>}
                    {copies(r) > 0 && <span key={copies(r)} className={r.id === justAdded ? 'badge badge-owned just-added' : 'badge badge-owned'}>{tr('✓ Dans ta collection')}{copies(r) > 1 ? tr(' (×{0})', copies(r)) : ''}</span>}
                    {wantedItem(r) && <span className={r.id === justWanted ? 'badge badge-trade just-added' : 'badge badge-trade'}>{tr('♥ Recherchée')}</span>}
                  </p>
                  <dl className="facts">
                    {(compilations.get(r.id)?.length ?? 0) > 0 && (
                      <><dt>{tr('Jeux de la compilation')}</dt><dd className="compilation-games">{compilations.get(r.id)!.map((g, i) => (
                        <Fragment key={g.id}>{i > 0 && ' · '}{g.id === game.id ? <strong>{g.title}</strong> : <Link to={gamePath(g)}>{g.title}</Link>}</Fragment>
                      ))}</dd></>
                    )}
                    {r.product_code && (<><dt>{tr('Code produit')}</dt><dd className="code">{r.product_code}</dd></>)}
                    {r.release_region.length > 0 && (
                      <><dt>{tr('Sortie')}</dt><dd>{r.release_region.map((rr) => (rr.release_date ? tr('{0} : {1}', regionName(rr.region), formatDate(rr.release_date, rr.date_precision)) : tr('{0} (date inconnue)', regionName(rr.region)))).join(' · ')}</dd></>
                    )}
                    {r.release_company.length > 0 && (
                      <><dt>{tr('Éditeur')}</dt><dd><StudioLinks companies={r.release_company.map((c) => ({ id: c.company.id, name: c.era_name ?? c.company.name, current: c.company.name }))} /></dd></>
                    )}
                    {(statsOf(r)?.owners ?? 0) + (statsOf(r)?.seekers ?? 0) > 0 && (
                      <><dt>{tr('Collectionneurs')}</dt><dd>{popularityText(statsOf(r)!.owners, statsOf(r)!.seekers)}</dd></>
                    )}
                    {pricesOf(r).length > 0 && (
                      <>
                        <dt title={tr("Médiane des prix d'achat notés par les membres ces 5 dernières années, état par état (cadeaux et échanges exclus). Elle apparaît à partir de 5 membres.")}>
                          {tr('Prix payés')}
                        </dt>
                        <dd><PriceSummary prices={pricesOf(r)} /></dd>
                      </>
                    )}
                    {/* La cote : les ventes réellement conclues sur les sites de vente de la région de la
                        version (lib/market.ts), ouvertes chez eux ; le site n'affiche ni ne garde ces prix */}
                    {(marketOf.get(r.id) ?? []).length > 0 && (
                      <>
                        <dt title={tr("Les objets réellement vendus ces derniers mois, au prix payé par l'acheteur, sur le site de vente de la région de cette version. La page s'ouvre chez eux, dans un nouvel onglet : Carte Mémoire n'affiche ni ne conserve ces prix.")}>
                          {tr('Cote du marché')}
                        </dt>
                        <dd className="market-links">
                          {(marketOf.get(r.id) ?? []).map((s) => (
                            <a key={s.site} href={s.url} target="_blank" rel="noopener noreferrer nofollow" className="button button-small market-link">
                              {tr('Voir les ventes conclues sur {0}', s.name)} <span aria-hidden="true">↗</span>
                              <span className="sr-only">{tr('(nouvel onglet)')}</span>
                            </a>
                          ))}
                        </dd>
                      </>
                    )}
                    {/* Des membres la proposent à l'échange ou à la vente : leur page, où ils disent comment les joindre */}
                    {offersOf(r).length > 0 && (
                      <>
                        <dt>{tr('Chez les membres')}</dt>
                        <dd className="trade-offers">
                          {offersOf(r).map((o, i) => (
                            <span key={`${o.member}-${i}`} className="trade-offer">
                              <span className={o.trade_status === 'for_sale' ? 'badge badge-sale' : 'badge badge-trade'}>{tradeStatusLabel(o.trade_status)}</span>{' '}
                              {tr('chez ')}<Link to={`/membre/${encodeURIComponent(o.member)}?onglet=echanges`}>{o.is_me ? tr('toi') : o.member}</Link>
                              {[conditionLabel(o.condition), contentsLabel(o)].filter(Boolean).length > 0 && (
                                <span className="muted small"> · {[conditionLabel(o.condition), contentsLabel(o)].filter(Boolean).join(' · ')}</span>
                              )}
                            </span>
                          ))}
                        </dd>
                      </>
                    )}
                    {codesOf(r).length > 0 && (
                      <>
                        <dt>{tr('Code-barres')}</dt>
                        <dd>
                          {codesOf(r).map((b) => (
                            <span key={b} className="barcode-value">
                              <span className="code">{formatBarcode(b)}</span>
                              {isModerator && (
                                <button type="button" className="link-button danger small" onClick={() => removeBarcode(r, b)} title={tr('Retirer ce code-barres (faux)')}>{tr('retirer')}</button>
                              )}
                            </span>
                          ))}
                        </dd>
                      </>
                    )}
                    {r.languages.length > 0 && (
                      <><dt>{tr('Langues')}</dt><dd>{languagesLong(r.languages)}</dd></>
                    )}
                    {/* Jeu sur plusieurs CD : leur nombre, et l'image de chacun quand on l'a (clic : en grand) */}
                    {((r.media_count ?? 1) > 1 || discImages(r.image).length > 1) && (
                      <>
                        <dt>{tr('Disques')}</dt>
                        <dd className="version-discs">
                          <span>{Math.max(r.media_count ?? 1, discImages(r.image).length)}</span>
                          {discImages(r.image).length > 1 && discImages(r.image).map((d, i) => (
                            <button key={d.id} type="button" className="version-disc" onClick={() => setZoomDisc({ src: coverUrl(d.path), alt: tr('{0}, disque {1}', r.local_title, i + 1) })}
                              title={tr('Disque {0} en grand', i + 1)} aria-label={tr('Disque {0} en grand', i + 1)}>
                              <img src={coverUrl(d.path)} alt="" loading="lazy" decoding="async" />
                            </button>
                          ))}
                        </dd>
                      </>
                    )}
                    {describeSpecs(r.specs, r.platform.spec_fields).map((s) => (
                      <Fragment key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></Fragment>
                    ))}
                  </dl>
                  <div className="actions">
                    {scanned && !codesOf(r).includes(scanned) && (
                      <button type="button" className="button button-small button-primary" disabled={busy === r.id} onClick={() => associate(r)}>
                        {tr("C'est ma version")}
                      </button>
                    )}
                    <button type="button" className={copies(r) > 0 || scanned ? 'button button-small' : 'button button-small button-primary'} onClick={() => addToCollection(r)}>
                      {copies(r) > 0 ? tr('Ajouter un autre exemplaire') : tr('Ajouter à ma collection')}
                    </button>
                    {canTick && copies(r) === 0 && (
                      <button type="button" className={wantedItem(r) ? `wish-button active${r.id === justWanted ? ' just-wanted' : ''}` : 'wish-button'} aria-pressed={Boolean(wantedItem(r))}
                        disabled={busy === r.id} onClick={() => toggleWanted(r)}>
                        {wantedItem(r) ? tr('♥ Recherchée') : tr('♡ Je la cherche')}
                      </button>
                    )}
                    {copies(r) > 0 && <Link to="/collection" className="small">{tr('Voir ma collection')}</Link>}
                    {/* Contribuer : une jaquette manquante reste un appel bien visible ; sinon,
                        les deux propositions sont rangées sous « Contribuer », pour alléger chaque
                        version (une fiche en compte parfois dix) */}
                    {r.image.some((i) => i.type === 'front') ? (
                      <details className="version-more">
                        <summary className="link-button small">{tr('Contribuer')}</summary>
                        <span className="version-more-actions">
                          <button type="button" className="link-button small" onClick={() => proposeCover(r)}>{isModerator ? tr('Remplacer la jaquette') : tr('Proposer une meilleure jaquette')}</button>
                          <button type="button" className="link-button small" onClick={() => proposeCover(r, 'back')}>{backLabel(r)}</button>
                          <button type="button" className="link-button small" onClick={() => proposeCover(r, 'spine')}>{spineLabel(r)}</button>
                          <button type="button" className="link-button small" onClick={() => suggestCorrection(r.id)}>{tr('Corriger cette version')}</button>
                        </span>
                      </details>
                    ) : (
                      <>
                        <button type="button" className="button button-small" onClick={() => proposeCover(r)}>{isModerator ? tr('Ajouter une jaquette') : tr('Proposer une jaquette')}</button>
                        <button type="button" className="link-button small" onClick={() => suggestCorrection(r.id)}>{tr('Corriger cette version')}</button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Fragment>
      ))}

      {/* Contribuer : après les versions, l'essentiel pour qui consulte la fiche */}
      <section className="panel contribute">
        <h2>{tr('Une info manque ou est fausse ?')}</h2>
        <p className="muted small">{isModerator
          ? tr('Tu es modérateur : tes corrections, résumés et jaquettes s’appliquent tout de suite, sans passer par la modération.')
          : tr("La base est collaborative : chaque proposition est relue par un modérateur avant d'apparaître.")}</p>
        <div className="actions">
          <button type="button" className="button button-primary" onClick={() => suggestCorrection(null)}>
            {isModerator ? tr('Corriger la fiche') : tr('Suggérer une correction')}
          </button>
          <Link to={`/proposer?jeu=${game.id}`} className="button">{tr('Proposer une version manquante')}</Link>
          <button type="button" className="button" onClick={() => (session ? setProposeSummary(true) : navigate(`/connexion?next=${encodeURIComponent(location.pathname)}`))}>
            {isModerator ? (game.summary ? tr('Réécrire le résumé') : tr('Écrire le résumé')) : game.summary ? tr('Proposer un meilleur résumé') : tr('Proposer un résumé')}
          </button>
        </div>
        {/* Un problème qui ne se corrige pas par un champ (doublon, jeu qui n'existe pas…) */}
        <p className="small">
          <button type="button" className="link-button" onClick={() => (session ? setReporting(true) : navigate(`/connexion?next=${encodeURIComponent(location.pathname)}`))}>
            {tr('Signaler un autre problème')}
          </button>
        </p>
      </section>
      {correcting && (
        <Suspense fallback={null}>
          <SuggestCorrection game={game} initialReleaseId={correcting.releaseId} onClose={() => setCorrecting(null)} onApplied={() => setRetry((n) => n + 1)} />
        </Suspense>
      )}
      {opening && <CaseOpening opening={opening} onDone={() => setOpening(null)} />}
      {zoomDisc && <ImageZoom src={zoomDisc.src} alt={zoomDisc.alt} onClose={() => setZoomDisc(null)} />}
      {viewing && <CaseViewer pulled={viewing} onClose={() => setViewing(null)} />}
      {coverFor && (
        <Suspense fallback={null}>
          <CoverProposal open release={coverFor.release} side={coverFor.side} gameTitle={game.title} onClose={() => setCoverFor(null)} onApplied={() => setRetry((n) => n + 1)} />
        </Suspense>
      )}
      {toast}
    </article>
  );
}

// « 12 membres l'ont · 3 le cherchent »
function popularityText(owners: number, seekers: number): string {
  return [
    owners > 0 && (owners > 1 ? tr('{0} membres l’ont', owners) : tr('{0} membre l’a', owners)),
    seekers > 0 && (seekers > 1 ? tr('{0} le cherchent', seekers) : tr('{0} le cherche', seekers)),
  ].filter(Boolean).join(' · ');
}

// Studios cliquables : leurs jeux dans le catalogue
// Un éditeur s'affiche sous son nom de l'époque (current = nom actuel de la société, pour le
// lien) ; deux sociétés au même nom affiché (Infogrames et Atari SA en 2002) n'en font qu'un
function StudioLinks({ companies }: { companies: { id: number; name: string; current?: string }[] }) {
  const shown = companies.filter((c, i) => companies.findIndex((o) => o.name === c.name) === i);
  return (
    <>
      {shown.map((c, i) => (
        <Fragment key={c.id}>
          {i > 0 && ', '}
          <Link to={`/catalogue?studio=${c.id}`} title={tr('Tous les jeux de {0}', c.current ?? c.name)}>{c.name}</Link>
        </Fragment>
      ))}
    </>
  );
}

// Proposer un résumé écrit par soi-même (validé ensuite par un modérateur ; celui d'un
// modérateur est publié tout de suite)
function SummaryProposal({ open, onClose, game, onApplied }: { open: boolean; onClose: () => void; game: Game; onApplied: () => void }) {
  const { isModerator } = useAuth();
  const [text, setText] = useState('');
  const [sources, setSources] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<'pending' | 'approved' | null>(null);
  const length = text.trim().length;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (length < 20) return setError(tr('Le résumé doit faire au moins 20 caractères.'));
    setBusy(true);
    setError('');
    const { data, error } = await supabase.from('submission').insert({
      action: 'update',
      target: 'game',
      target_id: game.id,
      data: { summary: text.trim() },
      sources: sources.trim() || null,
    }).select('id').single();
    if (error) {
      setBusy(false);
      return setError(errorMessage(error));
    }
    const status = await submissionStatus((data as { id: number }).id);
    setBusy(false);
    setSent(status);
    if (status === 'approved') onApplied();
  }

  function close() {
    onClose();
    setTimeout(() => { setSent(null); setText(''); setSources(''); setError(''); }, 250);
  }

  return (
    <Dialog open={open} onClose={close} title={tr('Résumé de « {0} »', game.title)}>
      {sent ? (
        <>
          <p className="success">{sent === 'approved'
            ? tr('C’est en ligne : tu es modérateur, ton résumé remplace l’ancien tout de suite.')
            : tr('Merci ! Ton résumé sera publié après validation par un modérateur.')}</p>
          <div className="actions"><button type="button" className="button" onClick={close}>{tr('Fermer')}</button></div>
        </>
      ) : (
        <form onSubmit={submit} className="form">
          <p className="muted small">
            {tr("Écris avec tes propres mots : pas de copier-coller d'un autre site (droits d'auteur).")}
            {game.summary_source && (isModerator ? tr(' Ton texte remplacera celui de Wikipédia.') : tr(' Une fois validé, ton texte remplacera celui de Wikipédia.'))}
          </p>
          <label className="field">
            <span className="field-label">{tr('Résumé ({0} / 3000 caractères)', length)}</span>
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={8} maxLength={3000} required autoFocus />
          </label>
          <label className="field">
            <span className="field-label">{tr('Sources (facultatif)')}</span>
            <input value={sources} onChange={(e) => setSources(e.target.value)} maxLength={1000} placeholder={tr("J'ai fini le jeu, notice du jeu…")} />
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button type="button" className="button" onClick={close}>{tr('Annuler')}</button>
            <button type="submit" className="button button-primary" disabled={busy || length < 20}>{tr('Envoyer')}</button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

// Version sortie dans un seul pays (version française, allemande…) : son nom, pour la
// distinguer d'un coup d'œil des autres versions de la même zone
// (sauf s'il répète la zone : le Japon pour le NTSC-J, les États-Unis pour le NTSC-U)
function countryOf(release: Release): string | null {
  const countries = [...new Map(release.release_region.filter((rr) => /^[A-Z]{2}$/.test(rr.region.code))
    .map((rr) => [rr.region.code, regionName(rr.region)])).entries()];
  if (countries.length !== 1) return null;
  const [code, name] = countries[0];
  return (release.zone === 'NTSC-J' && code === 'JP') || (release.zone === 'NTSC-U' && code === 'US') ? null : name;
}
