import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { errorMessage } from '../lib/errors';
import { safeNext } from '../auth/RequireAuth';
import { useAuth } from '../auth/AuthContext';
import { codeStillNeeded } from '../lib/trust';
import { DEFAULT_IDLE_MINUTES, rememberIdleMinutes, STAY_SIGNED_IN_MINUTES, staysSignedIn } from '../lib/preferences';
import { tr } from '../lib/i18n';
import { usePageTitle } from '../lib/title';
import { useTurnstile } from '../lib/turnstile';
import { TurnstileBox } from '../components/TurnstileBox';

export function Login() {
  usePageTitle(tr('Connexion'));
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Rester connecté sur cet appareil : 30 jours sans activité avant la déconnexion automatique
  // (modérateurs : une journée, lib/preferences.ts), sinon le délai conseillé (une heure)
  const [stay, setStay] = useState(staysSignedIn);
  const { refresh } = useAuth();
  const turnstile = useTurnstile('login');
  const passkeysSupported = typeof window !== 'undefined' && 'PublicKeyCredential' in window;

  // Après connexion : le code du second facteur, sauf passkey ou navigateur de confiance
  async function afterSignIn() {
    rememberIdleMinutes(stay ? STAY_SIGNED_IN_MINUTES : DEFAULT_IDLE_MINUTES);
    const { data } = await supabase.auth.getSession();
    if (data.session && await codeStillNeeded(data.session)) {
      navigate(`/connexion/verification?next=${encodeURIComponent(next)}`, { replace: true });
    } else {
      await refresh();
      navigate(next, { replace: true });
    }
  }

  async function signInWithPassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: await turnstile.takeToken() } });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    await afterSignIn();
  }

  async function signInWithPasskey() {
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.signInWithPasskey({ options: { captchaToken: await turnstile.takeToken() } });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    await afterSignIn();
  }

  return (
    <section className="panel narrow">
      <h1>{tr('Connexion')}</h1>
      {params.get('confirme') && <p className="success">{tr('Adresse e-mail confirmée : tu peux te connecter.')}</p>}
      {params.get('raison') === 'inactivite' && (
        <p className="notice">{tr('Tu as été déconnecté après une période sans activité, pour protéger ton compte. Reconnecte-toi pour reprendre où tu en étais.')}</p>
      )}
      {/* Arrivé ici en voulant proposer ou ranger sa collection : on dit pourquoi */}
      {next.startsWith('/proposer') && (
        <p className="notice">{tr('Pour proposer un jeu, une version ou une jaquette, connecte-toi : chaque proposition est signée par son auteur et relue par un modérateur. Pas encore de compte ?')} <Link to="/inscription">{tr('Crée-le gratuitement')}</Link>.</p>
      )}
      {next.startsWith('/collection') && (
        <p className="notice">{tr('Connecte-toi pour ranger ta collection : les versions que tu possèdes, celles que tu cherches, leur état et leur prix. Pas encore de compte ?')} <Link to="/inscription">{tr('Crée-le gratuitement')}</Link>.</p>
      )}

      <label className="check-row">
        <input type="checkbox" checked={stay} onChange={(e) => setStay(e.target.checked)} />
        <span>
          {tr('Rester connecté sur cet appareil')}
          <span className="hint">{tr('30 jours sans activité avant d’être déconnecté (une journée pour un modérateur). Pas sur un ordinateur partagé. Modifiable dans Mon compte.')}</span>
        </span>
      </label>

      {passkeysSupported && (
        <>
          <button type="button" className="button button-primary button-block" onClick={signInWithPasskey} disabled={busy}>
            {tr('Se connecter avec une passkey')}
          </button>
          <p className="muted small center">{tr('Empreinte, visage, Windows Hello ou clé de sécurité : la méthode la plus sûre.')}</p>
          <p className="separator"><span>ou</span></p>
        </>
      )}

      <form onSubmit={signInWithPassword} className="form">
        <label className="field">
          <span className="field-label">{tr('Adresse e-mail')}</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} maxLength={254} />
        </label>
        <label className="field">
          <span className="field-label">{tr('Mot de passe')}</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} maxLength={128} />
        </label>
        <TurnstileBox turnstile={turnstile} />
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" className="button button-block" disabled={busy}>{tr('Se connecter')}</button>
      </form>

      <p className="small center">
        <Link to="/mot-de-passe-oublie">{tr('Mot de passe oublié ?')}</Link> · <Link to="/inscription">{tr('Créer un compte')}</Link>
      </p>
    </section>
  );
}
