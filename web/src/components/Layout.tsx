import { Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { supabase } from '../lib/supabase';
import { useConfirm } from './Confirm';
import { NavIcon, type NavIconName } from './NavIcon';
import { ScannerProvider, useScanner } from './Scanner';
import { IdleLogout } from '../auth/IdleLogout';
import { TrophyWatcher } from './TrophyWatcher';
import { ErrorBoundary } from './ErrorBoundary';
import { tr, lang, setLanguage, offerEnglish, keepFrench } from '../lib/i18n';
import { Avatar } from './Avatar';

// Chaque rubrique a son symbole et sa couleur, les mêmes partout (titres des pages, cartes
// de bienvenue) : △ explorer (recherche, catalogue), ○ collection, ✕ scanner, □ contribuer
const LINKS: { to: string; label: string; short?: string; icon: NavIconName; accent: string }[] = [
  { to: '/', label: tr('Rechercher'), icon: 'search', accent: 'triangle' },
  { to: '/catalogue', label: tr('Catalogue'), icon: 'catalog', accent: 'triangle' },
  { to: '/collection', label: tr('Ma collection'), short: tr('Collection'), icon: 'collection', accent: 'circle' },
  { to: '/proposer', label: tr('Proposer un jeu'), short: tr('Proposer'), icon: 'propose', accent: 'square' },
];

// Libellé long sur grand écran, court quand la place manque
function NavLabel({ long, short }: { long: string; short?: string }) {
  if (!short) return <span className="nav-label">{long}</span>;
  return (
    <>
      <span className="nav-label nav-label-long">{long}</span>
      <span className="nav-label nav-label-short">{short}</span>
    </>
  );
}

export function Layout() {
  return (
    <ScannerProvider>
      <Frame />
    </ScannerProvider>
  );
}

// Navigateur dans une autre langue que le français : le site (en français par défaut)
// propose l'anglais, une fois. Écrit en anglais, et jamais repris dans les extraits de
// Google (data-nosnippet).
function EnglishOffer() {
  const [open, setOpen] = useState(offerEnglish);
  if (!open) return null;
  return (
    <div className="language-offer" lang="en" data-nosnippet="">
      <span>This site is also available in English.</span>
      <button type="button" className="button button-small button-primary" onClick={() => setLanguage('en')}>Switch to English</button>
      <button type="button" className="link-button" onClick={() => { keepFrench(); setOpen(false); }}>Keep French</button>
    </div>
  );
}

// Langue du site : le bouton propose l'autre langue, écrit dans cette langue
function LanguageSwitch() {
  const next = lang === 'fr' ? 'en' : 'fr';
  return (
    <button type="button" className="lang-switch" lang={next} onClick={() => setLanguage(next)}
      title={next === 'en' ? 'Read this site in English' : 'Lire ce site en français'}
      aria-label={next === 'en' ? 'English version' : 'Version française'}>
      {next.toUpperCase()}
    </button>
  );
}

// Téléphone relié au scanner (depuis l'ordinateur) : on le rappelle, et on peut délier
function PhoneLinkBadge() {
  const { linked, unlink } = useScanner();
  if (!linked) return null;
  return (
    <button type="button" className="phone-link" onClick={unlink} title={tr('Le téléphone envoie ses scans à cet ordinateur. Cliquer pour délier.')}>
      <span aria-hidden="true">📱</span>{tr(' Relié ')}<span className="sr-only">{tr(': délier le téléphone')}</span>
    </button>
  );
}

function Frame() {
  const { session, profile, signOut, isModerator } = useAuth();
  const confirm = useConfirm();

  async function confirmSignOut() {
    if (await confirm({
      title: tr('Se déconnecter'),
      message: tr('Tu devras te reconnecter pour retrouver ta collection (mot de passe ou passkey, et ton code si la double authentification est activée).'),
      confirmLabel: tr('Se déconnecter'),
    })) await signOut();
  }
  const location = useLocation();
  const [pending, setPending] = useState(0);
  // Page affichée : change avec l'adresse, sauf quand une page corrige sa propre adresse
  // (fiche de jeu : /jeu/36 → /jeu/ps1/final-fantasy-vii), qui reste alors telle quelle
  const [page, setPage] = useState({ path: location.pathname, key: location.pathname });
  if (page.path !== location.pathname) {
    const corrected = (location.state as { correctedFrom?: string } | null)?.correctedFrom === page.path;
    setPage({ path: location.pathname, key: corrected ? page.key : location.pathname });
  }

  // Titre de l'onglet : celui du site à chaque page (une fiche de jeu y met son titre ensuite ;
  // une page ouverte directement arrive avec le titre écrit pour les moteurs de recherche)
  useLayoutEffect(() => { document.title = tr('Carte Mémoire'); }, [page.key]);

  // Modérateurs : nombre de propositions en attente, rafraîchi à chaque page
  useEffect(() => {
    if (!isModerator) return;
    supabase.from('submission').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      .then(({ count }) => setPending(count ?? 0));
  }, [isModerator, page.key]);

  return (
    <div className="app">
      {/* Clavier et lecteurs d'écran : sauter le menu, aller directement à la page */}
      <a href="#contenu" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('contenu')?.focus(); }}>
        {tr('Aller au contenu')}
      </a>
      <header className="topbar">
        <Link to="/" className="logo" aria-label={tr('Carte Mémoire, accueil')}>
          <span className="logo-card" aria-hidden="true" />
          <span className="logo-text">{tr('Carte Mémoire')}</span>
        </Link>
        {/* Ordinateur : dans la barre du haut. Téléphone et tablette : barre d'onglets
            fixée en bas de l'écran, à portée de pouce (voir styles.css) */}
        <nav className="nav" aria-label={tr('Navigation principale')}>
          {LINKS.map((link) => (
            <NavLink key={link.to} to={link.to} end={link.to === '/'} className={`nav-link nav-${link.accent}`}>
              <NavIcon name={link.icon} />
              <NavLabel long={link.label} short={link.short} />
            </NavLink>
          ))}
          {isModerator && (
            <NavLink to="/moderation" className="nav-link nav-gold">
              <NavIcon name="moderation" />
              <NavLabel long={tr('Modération')} />
              {pending > 0 && <span className="count-badge" aria-label={tr('{0} en attente', pending)}>{pending}</span>}
            </NavLink>
          )}
        </nav>
        <div className="account">
          <LanguageSwitch />
          <PhoneLinkBadge />
          {session ? (
            <details className="account-menu">
              <summary>
                {profile && <Avatar username={profile.username} path={profile.avatar} size="small" />}
                <span className="account-name">{profile?.username ?? tr('Mon compte')}</span>
              </summary>
              <div className="account-menu-panel">
                {profile && <Link to={`/membre/${encodeURIComponent(profile.username)}`}>{tr('Ma page publique')}</Link>}
                <Link to="/trophees">{tr('Mes trophées')}</Link>
                <Link to="/compte">{tr('Mon compte et sécurité')}</Link>
                <Link to="/mes-propositions">{tr('Mes propositions')}</Link>
                <button type="button" className="link-button" onClick={confirmSignOut}>{tr('Se déconnecter')}</button>
              </div>
            </details>
          ) : (
            <>
              <Link to="/connexion" className="button button-small">{tr('Connexion')}</Link>
              <Link to="/inscription" className="button button-small button-primary">{tr('Inscription')}</Link>
            </>
          )}
        </div>
      </header>
      <EnglishOffer />

      {/* La clé change avec la page : l'animation d'arrivée se rejoue à chaque navigation */}
      <main className="main" id="contenu" tabIndex={-1} key={page.key}>
        {/* Pages chargées à la demande : message d'attente le temps de les recevoir */}
        <ErrorBoundary key={page.key}>
          <Suspense fallback={<p className="loading">{tr('Lecture de la carte mémoire…')}</p>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      {session && <IdleLogout />}
      {/* Trophées tout juste débloqués : annoncés en haut de l'écran */}
      {session && <TrophyWatcher userId={session.user.id} />}

      {/* Deux lignes : les licences et marques en un paragraphe, puis les liens */}
      <footer className="footer">
        <p className="footer-legal">
          {tr('Catalogue publié sous licence')}{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">{tr('CC BY-SA 4.0')}</a>{tr('. Données issues en partie de')}{' '}
          {/* Toutes les consoles : les listes de jeux de Wikipédia, Wikidata et Redump (détail dans les mentions légales) */}
          <a href="https://www.wikipedia.org" target="_blank" rel="noopener noreferrer">{tr('Wikipédia')}</a>{tr(', de ')}
          <a href="https://www.wikidata.org" target="_blank" rel="noopener noreferrer">{tr('Wikidata')}</a>{tr(' et de ')}
          <a href="http://redump.org" target="_blank" rel="noopener noreferrer">{tr('Redump')}</a>.{' '}
          {tr('Les jaquettes et visuels des jeux appartiennent à leurs éditeurs respectifs et ne sont pas couverts par la licence du catalogue.')}{' '}
          {/* Images importées de ScreenScraper (Cloudflare R2) : crédit obligatoire, licence non commerciale */}
          {tr('Images des jeux en grande partie de')}{' '}
          <a href="https://www.screenscraper.fr/" target="_blank" rel="noopener noreferrer">{tr('ScreenScraper')}</a>{tr(', sous licence')}{' '}
          <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">{tr('CC BY-NC-SA 4.0')}</a>.{' '}
          {tr('Site de fans indépendant, sans lien avec les constructeurs ni les éditeurs. Les noms de consoles et de jeux sont des marques de leurs propriétaires respectifs.')}
        </p>
        <p className="footer-links">
          <Link to="/mentions-legales">{tr('Mentions légales')}</Link> · <Link to="/conditions">{tr("Conditions d'utilisation")}</Link> ·{' '}
          <Link to="/confidentialite">{tr('Confidentialité')}</Link> ·{' '}
          {tr("Imaginé par Nameho, programmé avec l'aide d'une IA ·")}{' '}
          <a href="https://github.com/carte-memoire/carte-memoire.github.io" target="_blank" rel="noopener noreferrer">{tr('code source')}</a>
        </p>
      </footer>
    </div>
  );
}
