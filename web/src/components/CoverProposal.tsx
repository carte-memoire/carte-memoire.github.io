import { useRef, useState, type ClipboardEvent, type DragEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../lib/errors';
import { cameraAvailable, isTouchDevice } from '../lib/barcode';
import { caseFormatFor, type CaseFormat, type Quad } from '../lib/coverPhoto';
import { extensionOf, imageFromClipboard, loadPhoto } from '../lib/images';
import { usePhotoReceiver } from '../lib/photoLink';
import { editionLabel, zoneLabel } from '../lib/format';
import type { Release } from '../lib/types';
import { CoverCamera } from './CoverCamera';
import { CoverEditor } from './CoverEditor';
import { Dialog } from './Dialog';
import { QrImage } from './Scanner';
import { siteUrl, tr } from '../lib/i18n';

type Step = 'choose' | 'camera' | 'phone' | 'web' | 'edit' | 'done';

// Proposer la jaquette d'une version : une image (ordinateur, téléphone, ou collée),
// une image d'un autre site (copiée là-bas, collée ou déposée ici), ou une photo (appareil
// photo du téléphone ; depuis un ordinateur, par un QR code), recadrée et redressée ici, puis
// envoyée aux modérateurs.
// Pas de champ « adresse de l'image » : la politique de sécurité du site (vite.config.ts) ne
// laisse la page se connecter qu'au site et à Supabase (protection contre le vol de session) ;
// copier-coller l'image passe, lui, par le presse-papiers, sans connexion.
export function CoverProposal({ open, onClose, release, gameTitle }: {
  open: boolean;
  onClose: () => void;
  release: Pick<Release, 'id' | 'local_title' | 'zone' | 'edition_type' | 'edition_name' | 'image'> & { platform: { short_name: string } };
  gameTitle: string;
}) {
  const hasCover = release.image.some((i) => i.type === 'front');
  return (
    <Dialog open={open} onClose={onClose} title={hasCover ? tr('Proposer une meilleure jaquette') : tr('Proposer une jaquette')} wide>
      <ProposalBody release={release} gameTitle={gameTitle} hasCover={hasCover} onClose={onClose} />
    </Dialog>
  );
}

function ProposalBody({ release, gameTitle, hasCover, onClose }: {
  release: Pick<Release, 'id' | 'local_title' | 'zone' | 'edition_type' | 'edition_name'> & { platform: { short_name: string } };
  gameTitle: string;
  hasCover: boolean;
  onClose: () => void;
}) {
  const { session } = useAuth();
  const [step, setStep] = useState<Step>('choose');
  const [format, setFormat] = useState<CaseFormat>(() => caseFormatFor(release.platform.short_name, release.edition_type, release.zone, release.edition_name));
  const [photo, setPhoto] = useState<{ image: HTMLCanvasElement; quad?: Quad } | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  // Photo prise sur le téléphone relié : le recadrage s'ouvre ici
  const receiver = usePhotoReceiver(step === 'phone' ? link : null, (p) => {
    setFormat(p.format);
    setPhoto({ image: p.image, quad: p.quad });
    setStep('edit');
  });

  async function openFile(file: Blob | null | undefined) {
    if (!file) return;
    setError('');
    try {
      setPhoto({ image: await loadPhoto(file) });
      setStep('edit');
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  function paste(e: ClipboardEvent) {
    if (step !== 'choose' && step !== 'web') return;
    const file = imageFromClipboard(e.clipboardData);
    if (file) {
      e.preventDefault();
      openFile(file);
    } else if (step === 'web' && /^\s*https?:\/\//i.test(e.clipboardData.getData('text'))) {
      // Une adresse collée au lieu de l'image : on ne peut pas aller la chercher (voir plus haut)
      e.preventDefault();
      setError(tr("C'est l'adresse de l'image, pas l'image : sur le site, choisis « Copier l'image » (et non « Copier l'adresse de l'image »)."));
    }
  }

  // « Coller l'image » : l'image copiée sur un autre site, lue dans le presse-papiers (le
  // navigateur peut demander la permission)
  async function pasteFromClipboard() {
    setError('');
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return await openFile(await item.getType(type));
      }
      setError(tr("Pas d'image dans le presse-papiers : sur le site, fais d'abord un clic droit (ou un appui long) sur l'image, puis « Copier l'image »."));
    } catch {
      setError(tr("Ton navigateur n'a pas laissé lire le presse-papiers : colle l'image avec Ctrl+V (ou appui long, puis « Coller ») dans le cadre ci-dessous."));
    }
  }

  // Image déposée (glissée depuis un autre onglet ou depuis l'ordinateur)
  function drop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = imageFromClipboard(e.dataTransfer);
    if (file) return openFile(file);
    setError(tr("Ce site ne laisse pas glisser ses images : fais plutôt un clic droit sur l'image, « Copier l'image », puis colle-la ici."));
  }

  function takePhoto() {
    setError('');
    if (isTouchDevice() && cameraAvailable()) return setStep('camera');
    setLink(crypto.randomUUID());
    setStep('phone');
  }

  // Envoi : l'image recadrée dans le dossier privé du membre, puis la proposition
  async function submit(blob: Blob) {
    const path = `${session!.user.id}/${crypto.randomUUID()}.${extensionOf(blob)}`;
    const { error: uploadError } = await supabase.storage.from('submission-images').upload(path, blob, { contentType: blob.type, upsert: false });
    if (uploadError) throw uploadError;
    const { error: insertError } = await supabase.from('submission')
      .insert({ action: 'create', target: 'image', target_id: release.id, data: { cover_path: path } });
    if (insertError) {
      await supabase.storage.from('submission-images').remove([path]);
      throw insertError;
    }
    setSent(URL.createObjectURL(blob));
    setStep('done');
  }

  const what = [release.local_title, zoneLabel(release.zone), editionLabel(release)].filter(Boolean).join(' · ');

  return (
    <div className="cover-proposal" onPaste={paste}>
      <p className="muted small">{gameTitle !== release.local_title ? `${gameTitle} — ` : ''}{what}</p>

      {step === 'choose' && (
        <>
          <p>
            {hasCover
              ? tr('La jaquette actuelle est floue, abîmée ou pas celle de cette version ? Envoie la tienne : un modérateur la comparera avant de la remplacer.')
              : tr("Cette version n'a pas encore de jaquette. Envoie la tienne : un modérateur la vérifiera avant qu'elle apparaisse.")}
          </p>
          <div className="cover-sources">
            <button type="button" className="cover-source" onClick={takePhoto}>
              <span className="cover-source-icon" aria-hidden="true">📷</span>
              <strong>{tr('Prendre une photo')}</strong>
              <span className="muted small">{isTouchDevice() ? tr('Avec l’appareil photo de ce téléphone') : tr('Avec ton téléphone, grâce à un QR code')}</span>
            </button>
            <button type="button" className="cover-source" onClick={() => fileInput.current?.click()}>
              <span className="cover-source-icon" aria-hidden="true">🖼️</span>
              <strong>{tr('Choisir une image')}</strong>
              <span className="muted small">{isTouchDevice() ? tr('Dans les photos de ce téléphone') : tr('Un scan ou une photo de ton ordinateur (ou colle-la avec Ctrl+V)')}</span>
            </button>
            <button type="button" className="cover-source" onClick={() => { setError(''); setStep('web'); }}>
              <span className="cover-source-icon" aria-hidden="true">🌐</span>
              <strong>{tr('Depuis un site')}</strong>
              <span className="muted small">{tr('Une image trouvée sur internet : copie-la là-bas, colle-la ici')}</span>
            </button>
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
          <p className="hint">{tr("Ta photo ou ton scan de la boîte, ou une image d'un site que son auteur permet de réutiliser. Elle est redimensionnée et convertie ici, sans les informations cachées de la photo (lieu, appareil).")}</p>
        </>
      )}

      {step === 'web' && (
        <>
          <ol className="steps small">
            <li>{isTouchDevice()
              ? tr("Sur le site, appuie longuement sur l'image de la jaquette, puis « Copier l'image ».")
              : tr("Sur le site, fais un clic droit sur l'image de la jaquette, puis « Copier l'image ».")}</li>
            <li>{tr("Reviens ici et colle-la : tu la recadreras avant de l'envoyer.")}</li>
          </ol>
          <div className="cover-drop" onDragOver={(e) => e.preventDefault()} onDrop={drop}>
            <button type="button" className="button button-primary" onClick={pasteFromClipboard}>{tr("Coller l'image")}</button>
            {/* Cadre où coller à la main (appui long, puis « Coller » sur téléphone ; Ctrl+V) :
                rien ne s'y écrit, le collage est repris plus haut (paste) */}
            <textarea className="cover-paste-target" value="" onChange={() => undefined} rows={2} aria-label={tr("Coller l'image ici")}
              placeholder={isTouchDevice() ? tr('ou appuie longuement ici, puis « Coller »') : tr('ou Ctrl+V ici, ou fais glisser l’image dans ce cadre')} />
          </div>
          <p className="hint">{tr("Seulement une image que son auteur permet de réutiliser (une image libre, ta propre annonce…). Un modérateur la vérifiera avant qu'elle apparaisse.")}</p>
          <button type="button" className="link-button small" onClick={() => { setError(''); setStep('choose'); }}>{tr('Retour')}</button>
        </>
      )}

      {step === 'camera' && (
        <>
          <CoverCamera format={format} onFormat={setFormat} onPhoto={(image, quad) => { setPhoto({ image, quad }); setStep('edit'); }} />
          <button type="button" className="link-button small" onClick={() => setStep('choose')}>{tr('Retour')}</button>
        </>
      )}

      {step === 'phone' && link && (
        <>
          <QrImage url={siteUrl(`/scanner?photo=${link}&format=${format}`)} alt={tr('QR code à viser avec le téléphone pour prendre la photo')} />
          <p className={receiver.phoneReady ? 'success' : 'notice'} aria-live="polite">
            {receiver.progress
              ? tr('Réception de la photo… ({0} / {1})', receiver.progress.done, receiver.progress.total)
              : receiver.phoneReady ? tr('Téléphone relié : prends la photo de la jaquette, elle arrivera ici.') : tr('En attente du téléphone…')}
          </p>
          {receiver.failed && <p className="error">{tr("La photo est arrivée abîmée : reprends-la sur le téléphone.")}</p>}
          <ol className="steps small">
            <li>{tr("Ouvre l'appareil photo de ton téléphone et vise ce QR code.")}</li>
            <li>{tr('Touche le lien qui apparaît : l’appareil photo du site s’ouvre, avec un cadre à la taille de la boîte.')}</li>
            <li>{tr('Prends la photo et envoie-la : tu la recadreras ici, sur cet ordinateur.')}</li>
          </ol>
          <button type="button" className="link-button small" onClick={() => setStep('choose')}>{tr('Retour')}</button>
        </>
      )}

      {step === 'edit' && photo && (
        <CoverEditor image={photo.image} quad={photo.quad} format={format} onFormat={setFormat}
          onBack={() => { setPhoto(null); setStep('choose'); }} onDone={submit} />
      )}

      {step === 'done' && (
        <div className="scan-done" role="status">
          {sent && <img className="cover-sent" src={sent} alt={tr('Ta jaquette recadrée')} />}
          <h2>{tr('Merci, ta jaquette est envoyée !')}</h2>
          <p>{tr('Un modérateur va la vérifier. Tu suivras sa décision dans ')}<Link to="/mes-propositions" onClick={onClose}>{tr('Mes propositions')}</Link>.</p>
          <button type="button" className="button button-primary" onClick={onClose}>{tr('Fermer')}</button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}
