import { Link } from 'react-router-dom';
import { lang, locale, tr } from '../lib/i18n';
import { usePageTitle } from '../lib/title';

// Pages légales : mentions légales, confidentialité, conditions d'utilisation.
// L'éditeur est un particulier, à titre non professionnel : il peut rester sous pseudonyme
// (LCEN, art. 6, III, 2), ses hébergeurs pouvant l'identifier.
const PUBLISHER = 'Nameho';
// Adresse de contact (droits sur les données, contenus illicites, retrait d'une image).
// Lue dans les réglages (web/.env.local, et la variable du dépôt GitHub pour le site publié),
// et non écrite ici : changer d'adresse ne la laisse pas dans l'historique public du code.
const CONTACT_EMAIL: string = import.meta.env.VITE_CONTACT_EMAIL ?? '';
// Version des conditions d'utilisation, enregistrée avec chaque inscription
export const TERMS_VERSION = '2026-12-01';

// En anglais : la traduction aide à comprendre, le texte français fait foi
function TranslationNotice() {
  if (lang !== 'en') return null;
  return <p className="notice small">This English translation is provided for convenience only; the French version is the legally binding one.</p>;
}

function Contact() {
  return CONTACT_EMAIL
    ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
    : <>{tr("l'adresse de contact (bientôt indiquée ici)")}</>;
}

export function LegalNotice() {
  usePageTitle(tr('Mentions légales'));
  return (
    <article className="panel legal">
      <h1>{tr('Mentions légales')}</h1>
      <TranslationNotice />

      <h2>{tr('Éditeur du site')}</h2>
      <p>
        {tr('Carte Mémoire est édité par ')}<strong>{PUBLISHER}</strong>{tr(', un particulier, à titre non professionnel et sans but lucratif : le site est gratuit, sans publicité et ne vend rien.')}
      </p>
      <p>
        {tr("Conformément à l'article 6, III, 2 de la loi n° 2004-575 du 21 juin 2004 pour la confiance dans l'économie numérique, l'éditeur a choisi de rester sous pseudonyme ; ses hébergeurs disposent des éléments permettant de l'identifier.")}
      </p>
      <p>{tr('Directeur de la publication : ')}{PUBLISHER}{tr('. Contact : ')}<Contact />.</p>

      <h2>{tr('Conception')}</h2>
      <p>
        {tr('Le site a été imaginé par ')}{PUBLISHER}{tr(" : idées, choix et vérifications. Il a été programmé avec l'aide d'une intelligence artificielle (Claude, d'Anthropic). Les données du catalogue ne sont pas inventées par l'IA : elles viennent de Wikipédia, de Wikidata, de Redump et des membres. Le code est public, sur")}{' '}
        <a href="https://github.com/carte-memoire/carte-memoire.github.io" target="_blank" rel="noopener noreferrer">{tr('GitHub')}</a>.
      </p>

      <h2>{tr('Hébergement')}</h2>
      <p>
        {tr('Pages du site : GitHub, Inc. (service GitHub Pages), 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis ; téléphone : +1 877 448 4820 (')}<a href="https://github.com" target="_blank" rel="noopener noreferrer">{tr('github.com')}</a>).
      </p>
      <p>
        {tr('Base de données, comptes et images : Supabase Inc. (')}<a href="https://supabase.com" target="_blank" rel="noopener noreferrer">{tr('supabase.com')}</a>{tr('), sur des serveurs Amazon Web Services situés à Paris (région eu-west-3).')}
      </p>
      <p>
        {tr('Images des jeux importées de ScreenScraper : Cloudflare, Inc. (service R2), 101 Townsend Street, San Francisco, CA 94107, États-Unis (')}<a href="https://www.cloudflare.com" target="_blank" rel="noopener noreferrer">{tr('cloudflare.com')}</a>{tr("), sur des serveurs situés en Europe de l'Ouest.")}
      </p>

      <h2>{tr('Contenus et droits')}</h2>
      <p>
        {tr('Le catalogue (titres, dates, genres, codes produits…) est publié sous licence')}{' '}
        <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">{tr('CC BY-SA 4.0')}</a>{tr('. Il provient en partie de Wikipédia et de Wikidata, de Redump et de libretro-database, et des contributions des membres.')}
      </p>
      <p>
        {tr("Les jaquettes et visuels des jeux appartiennent à leurs éditeurs respectifs ; ils illustrent les fiches et ne sont pas couverts par la licence du catalogue. Un ayant droit qui souhaite le retrait d'une image peut écrire à ")}<Contact />{tr(' : elle sera retirée rapidement.')}
      </p>
      <p>
        {tr('Une grande partie des images des jeux (recto, verso, tranche et disque) vient de')}{' '}
        <a href="https://www.screenscraper.fr/" target="_blank" rel="noopener noreferrer">{tr('ScreenScraper')}</a>{tr(', base de données collaborative de passionnés, qui les diffuse sous licence')}{' '}
        <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">{tr('CC BY-NC-SA 4.0')}</a>{tr(" : elles peuvent être réutilisées en citant ScreenScraper, sans usage commercial et sous la même licence. Carte Mémoire les affiche gratuitement et sans publicité, redimensionnées pour le site ; elles ne sont pas couvertes par la licence du catalogue.")}
      </p>
      <p>
        {tr("Carte Mémoire est un site de fans, indépendant : il n'a aucun lien avec les constructeurs de consoles ni avec les éditeurs de jeux. Les noms de consoles, de jeux et de sociétés cités sont des marques de leurs propriétaires respectifs, employés uniquement pour désigner les produits.")}
      </p>

      <p>
        {tr('Les polices des cartes de collection (Bungee, Orbitron, Playfair Display et VT323) sont distribuées par leurs auteurs sous licence SIL Open Font License 1.1 ; leurs licences accompagnent les fichiers, dans le dossier « fonts » du site.')}
      </p>

      <h2>{tr('Signaler un contenu')}</h2>
      <p>
        {tr('Une erreur dans le catalogue : bouton « Signaler une erreur » sur la fiche du jeu. Un contenu illicite, ou qui porte atteinte à tes droits : écris à ')}<Contact />{tr(', en précisant la page concernée.')}
      </p>
      <p>
        <Link to="/conditions">{tr("Conditions d'utilisation")}</Link> · <Link to="/confidentialite">{tr('Données personnelles et confidentialité')}</Link>
      </p>
    </article>
  );
}

export function Privacy() {
  usePageTitle(tr('Données personnelles et confidentialité'));
  return (
    <article className="panel legal">
      <h1>{tr('Données personnelles et confidentialité')}</h1>
      <TranslationNotice />

      <h2>{tr('Qui est responsable ?')}</h2>
      <p>
        {PUBLISHER}{tr(", l'éditeur du site (voir les ")}<Link to="/mentions-legales">{tr('mentions légales')}</Link>{tr('), joignable à ')}<Contact />.
      </p>

      <h2>{tr('Quelles données, et pourquoi ?')}</h2>
      <ul>
        <li>
          <strong>{tr('Ton compte')}</strong>{tr(" : adresse e-mail, pseudo, mot de passe (enregistré sous une forme illisible, jamais en clair), passkeys et double authentification, et la version des conditions d'utilisation que tu as acceptée. Pour te connecter et protéger ton compte.")}
        </li>
        <li>
          <strong>{tr('Vérification du mot de passe')}</strong>{tr(" : quand tu choisis un mot de passe, le site vérifie qu'il n'apparaît pas dans des fuites de données connues (service Have I Been Pwned). Ton mot de passe n'est jamais envoyé : seuls les 5 premiers caractères de son empreinte chiffrée partent, et la comparaison se fait sur ton appareil.")}
        </li>
        <li>
          <strong>{tr('Vérification anti-robots')}</strong>{tr(" : sur les pages d'inscription, de connexion et de mot de passe oublié, le service Turnstile de Cloudflare vérifie que tu n'es pas un robot, le plus souvent sans rien te demander. Il analyse pour cela des données techniques (adresse IP, navigateur, façon d'utiliser la page), sans publicité ni suivi d'un site à l'autre. Pour protéger les comptes contre les robots (inscriptions en masse, essais de mots de passe).")}
        </li>
        <li>
          <strong>{tr('Photo de profil')}</strong>{tr(" (facultative) : visible par tout le monde à côté de ton pseudo (page publique, menu), même si ta collection est privée. Elle est recadrée, réduite à 256 px et réencodée sur ton appareil, ce qui efface ses données cachées et sa position GPS. Tu peux la retirer à tout moment ; elle est supprimée avec ton compte.")}
        </li>
        <li>
          <strong>{tr('Ta collection')}</strong>{tr(" : jeux possédés ou recherchés et leurs détails (état, prix, lieu d'achat, rangement, prêt, notes, priorité et prix maximum des jeux recherchés). Pour faire fonctionner ta collection. Elle est privée par défaut : personne d'autre ne la voit, à moins que tu la rendes publique. Même publique, sa page ne montre que les jeux, leur état, leur contenu et ce que tu proposes à l'échange : jamais les prix, les lieux et dates d'achat, le rangement, les prêts ni tes notes. Pour « Prêté à », un prénom suffit.")}
        </li>
        <li>
          <strong>{tr('Ta carte de collection')}</strong>{tr(" : le design, la police, la couleur et les jaquettes que tu enregistres pour ta carte à partager, gardés avec ton compte pour les retrouver sur tous tes appareils. Ils sont lisibles par tous, pour que la carte de ta collection publique s'affiche comme tu l'as voulue ; tant que ta collection est privée, les jaquettes choisies restent sur ton appareil.")}
        </li>
        <li>
          <strong>{tr("Échanges entre membres")}</strong>{tr(" (collection publique seulement) : ce que tu proposes à l'échange ou à la vente apparaît aussi sur la fiche du jeu et chez les membres qui le recherchent, avec ton pseudo, l'état et le contenu de l'exemplaire. Le contact que tu indiques pour les échanges (facultatif) est public : il s'affiche sur ta page et à côté de tes offres. N'y mets ni ton adresse ni ton téléphone ; tu peux l'effacer à tout moment dans « Mon compte ». Le site ne transmet aucun message : les échanges se font en dehors de Carte Mémoire.")}
        </li>
        <li>
          <strong>{tr("Cote de ta collection")}</strong>{tr(" : une fois par mois, quand tu ouvres Ma collection, le site note la valeur estimée de ta collection et son nombre d'exemplaires, pour en tracer la courbe. Elle n'est visible que de toi et disparaît avec ton compte.")}
        </li>
        <li>
          <strong>{tr("Import et carte de collection")}</strong>{tr(" : un fichier importé est lu sur ton appareil ; seuls les titres, codes produits et codes-barres sont envoyés pour retrouver les jeux, et seules les lignes que tu valides entrent dans ta collection. La carte de collection à partager est dessinée sur ton appareil : rien n'est envoyé.")}
        </li>
        <li>
          <strong>{tr('Statistiques anonymes')}</strong>{tr(" : sur la fiche d'un jeu, le nombre de membres qui le possèdent ou le recherchent (collections privées comprises). Seulement des totaux, jamais qui.")}
        </li>
        <li>
          <strong>{tr('Codes-barres')}</strong>{tr(" : quand tu associes le code-barres d'une boîte à sa version, le code est public ; ton pseudo n'est visible que des modérateurs (historique des modifications).")}
        </li>
        <li>
          <strong>{tr('Appareil photo')}</strong>{tr(" : utilisé seulement quand tu le demandes (scanner un code-barres, photographier une jaquette), et seulement pendant ce temps. La lecture d'un code-barres se fait sur ton appareil : aucune image n'est envoyée. La photo d'une jaquette prise avec ton téléphone pour ton ordinateur passe directement de l'un à l'autre (par Supabase), sans être conservée en chemin. L'image recadrée est réenregistrée sans ses informations cachées (lieu, modèle d'appareil) ; elle n'est envoyée qu'au moment où tu la proposes, reste visible des seuls modérateurs jusqu'à leur décision, puis est publiée si elle est acceptée, ou effacée si elle est refusée ou que tu retires ta proposition.")}
        </li>
        <li>
          <strong>{tr('Tes contributions')}</strong>{tr(' : propositions, signalements, modifications du catalogue, avec ton pseudo. Pour construire le catalogue collaboratif et garder un historique des changements.')}
        </li>
        <li>
          <strong>{tr('Données techniques')}</strong>{tr(' : journaux de connexion tenus par nos hébergeurs (adresse IP, date) : GitHub pour les pages du site, Supabase pour la base de données. Pour la sécurité.')}
        </li>
      </ul>
      <p>
        {tr('Base légale : le service que tu demandes en créant un compte (les ')}<Link to="/conditions">{tr("conditions d'utilisation")}</Link>{tr("), et l'intérêt légitime pour la sécurité et l'historique du catalogue. Aucune donnée n'est vendue, ni utilisée pour de la publicité.")}
      </p>

      <h2>{tr('Qui y a accès ?')}</h2>
      <p>
        {tr("Toi ; les modérateurs pour les propositions, signalements et l'historique, et la liste des pseudos (jamais ta collection privée) ; l'administrateur du site pour la gestion des comptes : adresse e-mail, dates d'inscription et de dernière connexion, nombre de jeux de ta collection (pas son contenu) ; nos hébergeurs : Supabase, qui stocke les données sur des serveurs situés à Paris, et GitHub, qui sert les pages du site et garde l'adresse IP des visiteurs dans ses journaux de sécurité ; Brevo, société française qui envoie les e-mails du site (confirmation, codes, mot de passe oublié) ; et Cloudflare, pour la vérification anti-robots et l'envoi des images des jeux (il garde l'adresse IP des visiteurs dans ses journaux techniques). GitHub, Supabase et Cloudflare étant des sociétés américaines, elles s'engagent par contrat (clauses contractuelles types de la Commission européenne) à protéger ces données.")}
      </p>

      <h2>{tr('Combien de temps ?')}</h2>
      <p>
        {tr('Tant que ton compte existe. Si tu le supprimes, ton compte, ton profil et ta collection sont effacés aussitôt ; tes contributions au catalogue restent, sans ton nom.')}
        {tr(' Des copies de sauvegarde de la base et des images sont faites régulièrement, et chacune est effacée au bout de 60 jours : une donnée supprimée disparaît donc aussi des sauvegardes en 60 jours au plus.')}
      </p>

      <h2>{tr('Tes droits')}</h2>
      <ul>
        <li>{tr('Consulter et corriger tes informations : ')}<Link to="/compte">{tr('Mon compte')}</Link>.</li>
        <li>{tr('Récupérer ta collection : bouton « Exporter » dans ')}<Link to="/collection">{tr('Ma collection')}</Link>{tr(' (fichier CSV).')}</li>
        <li>{tr('Tout effacer : « Supprimer mon compte » dans ')}<Link to="/compte">{tr('Mon compte')}</Link>.</li>
        <li>{tr('Pour toute autre demande (accès, opposition, limitation…) : ')}<Contact />{tr('. Réponse sous un mois.')}</li>
      </ul>
      <p>
        {tr('Tu peux aussi adresser une réclamation à la CNIL (')}<a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">{tr('cnil.fr')}</a>).
      </p>

      <h2>{tr('Cookies')}</h2>
      <p>
        {tr("Pas de cookies publicitaires, ni de mesure d'audience. Ton navigateur garde seulement ta session de connexion, tes préférences d'affichage (console, région, liste ou jaquettes, animations, design et jaquettes de ta carte de collection), la liste des trophées déjà annoncés et, si tu l'as demandé, sa marque de « navigateur de confiance » (30 jours sans code à 6 chiffres) : c'est indispensable au fonctionnement du site, donc aucun consentement n'est demandé.")}
        {tr(" La vérification anti-robots de Cloudflare n'est faite que pour la sécurité du site, pas pour te suivre.")}
        {tr(' Les polices des cartes de collection sont hébergées par le site lui-même : aucun service de polices extérieur n\'est appelé.')}
      </p>
    </article>
  );
}

export function Terms() {
  usePageTitle(tr("Conditions d'utilisation"));
  return (
    <article className="panel legal">
      <h1>{tr("Conditions d'utilisation")}</h1>
      <TranslationNotice />
      <p className="muted small">{tr('Version du ')}{new Date(TERMS_VERSION).toLocaleDateString(locale, { dateStyle: 'long' })}</p>

      <h2>{tr('1. Le site')}</h2>
      <p>
        {tr('Carte Mémoire recense les jeux vidéo, version par version, et permet à chacun de suivre sa collection. Le site est gratuit, sans publicité et ne vend rien ; il est édité par un particulier (voir les')}{' '}
        <Link to="/mentions-legales">{tr('mentions légales')}</Link>{tr('). Le consulter ne demande pas de compte.')}
      </p>

      <h2>{tr('2. Ton compte')}</h2>
      <ul>
        <li>{tr("Il est gratuit. Il faut avoir au moins 15 ans, ou l'accord d'un parent.")}</li>
        <li>{tr('Un compte par personne. Garde ton mot de passe secret : ce qui est fait avec ton compte est sous ta responsabilité.')}</li>
        <li>{tr("Ton pseudo est public : pas d'insulte, ni de nom qui imite une autre personne ou une marque.")}</li>
      </ul>

      <h2>{tr('3. Ta collection')}</h2>
      <p>
        {tr("Elle t'appartient et reste privée, sauf si tu la rends publique. Tu peux l'exporter à tout moment (fichier CSV). Les informations du catalogue et les estimations (prix médians payés par les membres, valeur de ta collection) sont données sans garantie : elles peuvent contenir des erreurs et ne sont pas une estimation professionnelle.")}
      </p>

      <h2>{tr('4. Échanges et ventes entre membres')}</h2>
      <ul>
        <li>{tr("Carte Mémoire ne vend rien et n'est pas un intermédiaire : il montre seulement qui propose quoi. Les échanges et les ventes se font directement entre membres, en dehors du site, sous leur seule responsabilité (état du jeu, envoi, paiement).")}</li>
        <li>{tr("Ne propose que des exemplaires que tu possèdes vraiment, décrits honnêtement. Interdits : copies pirates, et reproductions (« repros ») ou contrefaçons présentées comme des originaux.")}</li>
        <li>{tr("Le contact que tu indiques sert aux échanges : pas de publicité, de démarchage, ni de données personnelles d'une autre personne.")}</li>
        <li>{tr('Une offre trompeuse ou une arnaque : écris à ')}<Contact />{tr(". L'administrateur peut retirer une offre, suspendre ou supprimer un compte.")}</li>
      </ul>

      <h2>{tr('5. Tes contributions')}</h2>
      <ul>
        <li>
          {tr("Les jeux, versions, corrections et résumés que tu proposes sont relus par un modérateur avant d'être publiés.")}
        </li>
        <li>
          {tr('Une fois publiés, ces textes et données font partie du catalogue, sous licence')}{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noopener noreferrer">{tr('CC BY-SA 4.0')}</a>{tr(" : chacun peut les réutiliser, en citant la source et sous la même licence. En les proposant, tu acceptes cette licence et tu garantis qu'ils viennent de toi, ou d'une source compatible que tu indiques (Wikipédia, Wikidata…).")}
        </li>
        <li>
          {tr("Images : uniquement des photos ou scans de jeux (jaquette, disque, notice). Les visuels restent la propriété de leurs éditeurs et ne sont pas couverts par la licence du catalogue ; en envoyant une photo, tu autorises Carte Mémoire à l'afficher sur la fiche du jeu.")}
        </li>
        <li>
          {tr("Interdits : contenus illicites, injurieux ou haineux, publicité, données personnelles d'autrui, liens vers des copies pirates (ROM, ISO), envois en masse.")}
        </li>
        <li>
          {tr("Photo de profil : mêmes interdits, et pas de photo d'une autre personne sans son accord. Une photo inappropriée peut être retirée par l'administrateur.")}
        </li>
      </ul>

      <h2>{tr('6. Modération')}</h2>
      <p>
        {tr("Les modérateurs peuvent accepter, corriger, refuser ou retirer une contribution ; un refus est accompagné d'un motif. Toute modification du catalogue est notée dans un historique. En cas d'abus, l'administrateur peut suspendre un compte (pour une durée donnée ou sans limite) ou le supprimer.")}
      </p>

      <h2>{tr('7. Signaler un contenu')}</h2>
      <p>
        {tr("Une erreur : bouton « Signaler une erreur » sur la fiche du jeu. Un contenu illicite ou qui porte atteinte à tes droits (par exemple une image dont tu es l'ayant droit) : écris à ")}<Contact />{tr(" en indiquant la page ; le contenu sera examiné et, s'il le faut, retiré rapidement.")}
      </p>

      <h2>{tr('8. Disponibilité')}</h2>
      <p>
        {tr('Le site est fourni tel quel, sans garantie de disponibilité : il peut être interrompu, évoluer ou fermer. Pense à exporter ta collection de temps en temps.')}
      </p>

      <h2>{tr('9. Données personnelles')}</h2>
      <p>
        {tr('Voir ')}<Link to="/confidentialite">{tr('Données personnelles et confidentialité')}</Link>{tr('. Tu peux supprimer ton compte à tout moment dans « Mon compte » : ta collection est effacée, tes contributions au catalogue restent, sans ton nom.')}
      </p>

      <h2>{tr('10. Changements')}</h2>
      <p>
        {tr('Ces conditions peuvent évoluer ; un changement important sera annoncé sur le site. Elles sont soumises au droit français.')}
      </p>
    </article>
  );
}
