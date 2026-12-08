import { useEffect, useEffectEvent, useMemo, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../auth/AuthContext';
import { errorMessage } from '../lib/errors';
import { cameraAvailable, isTouchDevice } from '../lib/barcode';
import { backFormats, caseFormatFor, guessBackFormat, spineFormats, type BackFormat, type CaseFormat, type Quad, type SpineFormat } from '../lib/coverPhoto';
import { hasFoldedBack } from '../lib/cases';
import { extensionOf, imageFromClipboard, loadPhoto, notifyImagesChanged, removeCoverFiles } from '../lib/images';
import { fetchWebImage, imageFromTransfer, imageUrlFromText, isImageDrag } from '../lib/webImage';
import { usePhotoReceiver } from '../lib/photoLink';
import { editionLabel, zoneLabel } from '../lib/format';
import type { Release } from '../lib/types';
import { CoverCamera } from './CoverCamera';
import { CoverEditor } from './CoverEditor';
import { publishProposedCover } from './ProposedCover';
import { Dialog } from './Dialog';
import { QrImage } from './Scanner';
import { siteUrl, tr } from '../lib/i18n';

type Step = 'choose' | 'camera' | 'phone' | 'web' | 'edit' | 'done';

// Proposer la jaquette d'une version : une image (ordinateur, téléphone, ou collée),
// une image d'un autre site (glissée depuis son onglet, copiée là-bas puis collée ici, ou
// son adresse), ou une photo (appareil photo du téléphone ; depuis un ordinateur, par un QR
// code), recadrée et redressée ici, puis envoyée aux modérateurs. Celle d'un modérateur est
// publiée tout de suite.
// L'image d'un autre site passe par le relais du serveur (lib/webImage.ts) : la politique de
// sécurité du site (vite.config.ts) ne laisse la page se connecter qu'au site et à Supabase.
// Une image copiée (« Copier l'image »), elle, arrive par le presse-papiers, sans connexion.
// `side` : la jaquette (recto, par défaut), le verso de la boîte (montré au dos du boîtier 3D) ou
// sa tranche (l'étagère, les côtés du boîtier 3D)
export type CoverSide = 'front' | 'back' | 'spine';
export function CoverProposal({ open, onClose, onApplied, release, gameTitle, side = 'front' }: {
  open: boolean;
  onClose: () => void;
  // Jaquette publiée tout de suite (modérateur) : la fiche se recharge
  onApplied?: () => void;
  release: Pick<Release, 'id' | 'local_title' | 'zone' | 'edition_type' | 'edition_name' | 'image'> & { platform: { short_name: string } };
  gameTitle: string;
  side?: CoverSide;
}) {
  const { isModerator } = useAuth();
  const hasCover = release.image.some((i) => i.type === side);
  const title = side === 'spine'
    ? (isModerator ? (hasCover ? tr('Remplacer la tranche') : tr('Ajouter la tranche')) : (hasCover ? tr('Proposer une meilleure tranche') : tr('Proposer la tranche')))
    : side === 'back'
    ? (isModerator ? (hasCover ? tr('Remplacer le verso') : tr('Ajouter le verso')) : (hasCover ? tr('Proposer un meilleur verso') : tr('Proposer le verso')))
    : isModerator
      ? (hasCover ? tr('Remplacer la jaquette') : tr('Ajouter une jaquette'))
      : (hasCover ? tr('Proposer une meilleure jaquette') : tr('Proposer une jaquette'));
  return (
    <Dialog open={open} onClose={onClose} title={title} wide>
      <ProposalBody release={release} gameTitle={gameTitle} hasCover={hasCover} side={side} onClose={onClose} onApplied={onApplied} />
    </Dialog>
  );
}

function ProposalBody({ release, gameTitle, hasCover, side, onClose, onApplied }: {
  release: Pick<Release, 'id' | 'local_title' | 'zone' | 'edition_type' | 'edition_name'> & { platform: { short_name: string } };
  gameTitle: string;
  hasCover: boolean;
  side: CoverSide;
  onClose: () => void;
  onApplied?: () => void;
}) {
  const back = side === 'back';
  const spine = side === 'spine';
  const spineChoices = useMemo(() => spineFormats(release.zone), [release.zone]);
  const [spineFormat, setSpineFormat] = useState<SpineFormat>('spine');
  const { session, isModerator } = useAuth();
  const [step, setStep] = useState<Step>('choose');
  const [format, setFormat] = useState<CaseFormat>(() => caseFormatFor(release.platform.short_name, release.edition_type, release.zone, release.edition_name));
  const [photo, setPhoto] = useState<{ image: HTMLCanvasElement; quad?: Quad } | null>(null);
  // Verso PS1 : le dos seul, ou la feuille entière avec ses deux tranches (lib/cases.ts)
  const folded = back && hasFoldedBack(release.platform.short_name, release.edition_type, release.edition_name);
  const foldedFormats = useMemo(() => backFormats(release.zone), [release.zone]);
  const [backFormat, setBackFormat] = useState<BackFormat>('back');
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  // Jaquette déjà en ligne (envoyée par un modérateur)
  const [published, setPublished] = useState(false);
  // Image d'un autre site en cours de téléchargement (relais du serveur)
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [address, setAddress] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  // Étapes où une image collée ou déposée est reprise
  const accepting = step === 'choose' || step === 'web';

  // Photo prise sur le téléphone relié : le recadrage s'ouvre ici
  const receiver = usePhotoReceiver(step === 'phone' ? link : null, (p) => {
    setFormat(p.format);
    edit(p.image, p.quad);
  });

  // Recadrage de l'image reçue. Verso PS1 : avec ses tranches si elle est nettement plus large
  // que le dos seul (le membre peut changer)
  function edit(image: HTMLCanvasElement, quad?: Quad) {
    if (folded) setBackFormat(guessBackFormat(image.width / image.height, release.zone));
    setPhoto({ image, quad });
    setStep('edit');
  }

  async function openFile(file: Blob | null | undefined) {
    if (!file) return;
    setError('');
    try {
      edit(await loadPhoto(file, side));
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  // Image d'un autre site, par son adresse ou glissée : téléchargée par le relais du serveur
  async function openRemote(pending: Promise<File>) {
    setError('');
    setLoading(true);
    try {
      await openFile(await pending);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  // Ctrl+V (ou appui long, « Coller ») n'importe où dans la fenêtre : l'image copiée sur un
  // autre site (« Copier l'image »), ou son adresse (« Copier l'adresse de l'image »)
  function paste(e: ClipboardEvent) {
    if (!accepting || loading) return;
    const file = imageFromClipboard(e.clipboardData);
    const url = file ? null : imageUrlFromText(e.clipboardData.getData('text'));
    if (file) {
      e.preventDefault();
      openFile(file);
    } else if (url) {
      e.preventDefault();
      setStep('web');
      openRemote(fetchWebImage(url));
    }
  }

  // « Coller l'image » : l'image (ou son adresse) copiée sur un autre site, lue dans le
  // presse-papiers (le navigateur peut demander la permission)
  async function pasteFromClipboard() {
    setError('');
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return await openFile(await item.getType(type));
        const url = item.types.includes('text/plain') ? imageUrlFromText(await (await item.getType('text/plain')).text()) : null;
        if (url) return await openRemote(fetchWebImage(url));
      }
      setError(tr("Pas d'image dans le presse-papiers : sur le site, fais d'abord un clic droit (ou un appui long) sur l'image, puis « Copier l'image »."));
    } catch {
      setError(tr("Ton navigateur n'a pas laissé lire le presse-papiers : colle l'image avec Ctrl+V (ou appui long, puis « Coller ») dans le cadre ci-dessous."));
    }
  }

  // Image déposée n'importe où dans la fenêtre : un fichier de l'ordinateur, ou une image
  // glissée depuis la page d'un autre site (son adresse, téléchargée par le relais)
  function dragOver(e: DragEvent<HTMLDivElement>) {
    if (!accepting || loading || !isImageDrag(e.dataTransfer)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    setDragging(true);
  }

  function drop(e: DragEvent<HTMLDivElement>) {
    setDragging(false);
    if (!accepting || loading) return;
    e.preventDefault();
    dropped(e.dataTransfer);
  }

  function dropped(data: DataTransfer | null) {
    const pending = imageFromTransfer(data);
    if (pending) return openRemote(pending);
    setError(tr("Ce site ne laisse pas glisser ses images : fais plutôt un clic droit sur l'image, « Copier l'image », puis colle-la ici."));
  }

  // Dès qu'une image arrive au-dessus de la page (même à côté de la fenêtre), la fenêtre se
  // couvre du cadre « Dépose l'image ici » ; lâchée à côté (titre, fond de la page), elle est
  // prise quand même, plutôt que de laisser le navigateur quitter le site pour l'afficher
  const outside = useEffectEvent((e: globalThis.DragEvent) => {
    if (e.type === 'dragleave') {
      if (!e.relatedTarget) setDragging(false); // sortie de la fenêtre du navigateur
      return;
    }
    if (e.type === 'dragend') return setDragging(false);
    if (e.defaultPrevented || !isImageDrag(e.dataTransfer)) return;
    e.preventDefault();
    if (e.type === 'dragover') {
      if (accepting && !loading) {
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
        setDragging(true);
      } else if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'none';
      }
      return;
    }
    setDragging(false);
    if (accepting && !loading) dropped(e.dataTransfer);
  });
  useEffect(() => {
    const listener = (e: globalThis.DragEvent) => outside(e);
    const types = ['dragover', 'dragleave', 'dragend', 'drop'] as const;
    for (const type of types) document.addEventListener(type, listener);
    return () => {
      for (const type of types) document.removeEventListener(type, listener);
    };
  }, []);

  function loadAddress(e: FormEvent) {
    e.preventDefault();
    const url = imageUrlFromText(address);
    if (!url) return setError(tr("Ce n'est pas l'adresse d'une image : elle doit commencer par https://."));
    openRemote(fetchWebImage(url));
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
    const { data, error: insertError } = await supabase.from('submission')
      .insert({ action: 'create', target: 'image', target_id: release.id, data: side === 'front' ? { cover_path: path } : { cover_path: path, image_type: side } })
      .select('id').single();
    if (insertError) {
      await supabase.storage.from('submission-images').remove([path]);
      throw insertError;
    }
    setPublished(isModerator && await publishNow((data as { id: number }).id, path));
    setSent(URL.createObjectURL(blob));
    setStep('done');
  }

  // Modérateur : sa jaquette est acceptée tout de suite, comme il l'aurait fait dans la
  // modération (Moderation.tsx, CoverSubmissionCard). En cas d'échec (double authentification
  // à revalider…), elle reste simplement en attente dans la file de modération.
  async function publishNow(submissionId: number, path: string): Promise<boolean> {
    let publicCover = '';
    try {
      publicCover = await publishProposedCover(path, null, `releases/${release.id}/${side === 'front' ? '' : `${side}-`}${crypto.randomUUID()}`, side);
      const { data, error: reviewError } = await supabase.rpc('review_submission', { submission_id: submissionId, approve: true, cover_path: publicCover });
      if (reviewError) throw reviewError;
      const replaced = (data as { replaced?: string[] }).replaced ?? [];
      if (replaced.length) await removeCoverFiles(replaced);
      await supabase.storage.from('submission-images').remove([path]);
      notifyImagesChanged();
      onApplied?.();
      return true;
    } catch {
      if (publicCover) await removeCoverFiles([publicCover]);
      return false;
    }
  }

  const what = [release.local_title, zoneLabel(release.zone), editionLabel(release)].filter(Boolean).join(' · ');

  return (
    <div className={dragging ? 'cover-proposal is-dragover' : 'cover-proposal'} onPaste={paste}
      onDragOver={dragOver} onDrop={drop}>
      {dragging && <div className="cover-drop-overlay" aria-hidden="true">{tr("Dépose l'image ici")}</div>}
      <p className="muted small">{gameTitle !== release.local_title ? `${gameTitle} — ` : ''}{what}</p>

      {step === 'choose' && (
        <>
          <p>
            {spine
              ? (isModerator
                ? (hasCover ? tr('Tu es modérateur : la tranche que tu envoies remplace tout de suite l’actuelle.') : tr('Tu es modérateur : la tranche que tu envoies est publiée tout de suite.'))
                : hasCover
                  ? tr('La tranche actuelle est floue, abîmée ou pas celle de cette version ? Envoie la tienne : un modérateur la comparera avant de la remplacer.')
                  : tr('La tranche de cette version manque encore. Envoie la tienne : un modérateur la vérifiera, puis on la verra sur l’étagère et sur le côté du boîtier en 3D.'))
              : back
              ? (isModerator
                ? (hasCover ? tr('Tu es modérateur : le verso que tu envoies remplace tout de suite l’actuel.') : tr('Tu es modérateur : le verso que tu envoies est publié tout de suite.'))
                : hasCover
                  ? tr('Le verso actuel est flou, abîmé ou pas celui de cette version ? Envoie le tien : un modérateur le comparera avant de le remplacer.')
                  : tr('Le dos de la boîte de cette version manque encore. Envoie le tien : un modérateur le vérifiera, puis on le verra au dos du boîtier en 3D.'))
              : isModerator
                ? (hasCover
                  ? tr('Tu es modérateur : la jaquette que tu envoies remplace tout de suite l’actuelle.')
                  : tr('Tu es modérateur : la jaquette que tu envoies est publiée tout de suite.'))
                : hasCover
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
              <span className="muted small">{isTouchDevice() ? tr('Une image trouvée sur internet : copie-la là-bas, colle-la ici') : tr('Une image trouvée sur internet : fais-la glisser ici, ou copie-la et colle-la')}</span>
            </button>
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={(e) => { openFile(e.target.files?.[0]); e.target.value = ''; }} />
          <p className="hint">{tr("Ta photo ou ton scan de la boîte, ou une image d'un site que son auteur permet de réutiliser. Elle est redimensionnée et convertie ici, sans les informations cachées de la photo (lieu, appareil).")}</p>
        </>
      )}

      {step === 'web' && (
        <>
          <ol className="steps small">
            {isTouchDevice() ? (
              <>
                <li>{tr("Sur le site, appuie longuement sur l'image de la jaquette, puis « Copier l'image » (ou « Copier l'adresse de l'image »).")}</li>
                <li>{tr("Reviens ici et colle-la : tu la recadreras avant de l'envoyer.")}</li>
              </>
            ) : (
              <>
                <li>{tr("Ouvre le site dans une autre fenêtre, à côté de celle-ci, et fais glisser l'image de la jaquette dans ce cadre.")}</li>
                <li>{tr("Ou fais un clic droit sur l'image, « Copier l'image » (ou « Copier l'adresse de l'image »), puis colle-la ici avec Ctrl+V.")}</li>
              </>
            )}
          </ol>
          <div className="cover-drop">
            <button type="button" className="button button-primary" onClick={pasteFromClipboard} disabled={loading}>{tr("Coller l'image")}</button>
            {/* Cadre où coller à la main (appui long, puis « Coller » sur téléphone ; Ctrl+V) :
                rien ne s'y écrit, le collage est repris plus haut (paste) */}
            <textarea className="cover-paste-target" value="" onChange={() => undefined} rows={2} aria-label={tr("Coller l'image ici")} disabled={loading}
              placeholder={isTouchDevice() ? tr('ou appuie longuement ici, puis « Coller »') : tr('ou Ctrl+V ici, ou fais glisser l’image dans ce cadre')} />
          </div>
          <form className="cover-address" onSubmit={loadAddress}>
            <label className="field">
              <span className="field-label">{tr("Ou l'adresse de l'image")}</span>
              <input type="url" inputMode="url" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="https://…/jaquette.jpg" disabled={loading} />
            </label>
            <button type="submit" className="button" disabled={loading || !address.trim()}>{tr('Charger')}</button>
          </form>
          {loading && <p className="notice" role="status">{tr("Chargement de l'image…")}</p>}
          <p className="hint">{isModerator
            ? tr('Seulement une image que son auteur permet de réutiliser (une image libre, ta propre annonce…).')
            : tr("Seulement une image que son auteur permet de réutiliser (une image libre, ta propre annonce…). Un modérateur la vérifiera avant qu'elle apparaisse.")}</p>
          <button type="button" className="link-button small" onClick={() => { setError(''); setStep('choose'); }}>{tr('Retour')}</button>
        </>
      )}

      {step === 'camera' && (
        <>
          <CoverCamera format={format} onFormat={setFormat} onPhoto={(image, quad) => edit(image, quad)} />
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

      {step === 'edit' && photo && (spine ? (
        <CoverEditor image={photo.image} quad={photo.quad} format={spineFormat} onFormat={setSpineFormat}
          formats={spineChoices} formatsLabel={tr('Ce que montre ton image')} formatHint={spineFormatHint(spineFormat)} maxSize={[1000, 1000]}
          onBack={() => { setPhoto(null); setStep('choose'); }} onDone={submit} />
      ) : folded ? (
        <CoverEditor image={photo.image} quad={photo.quad} format={backFormat} onFormat={setBackFormat}
          formats={foldedFormats} formatsLabel={tr('Ce que montre ton image')} formatHint={backFormatHint(backFormat)} maxSize={[1000, 1000]}
          onBack={() => { setPhoto(null); setStep('choose'); }} onDone={submit} />
      ) : (
        <CoverEditor image={photo.image} quad={photo.quad} format={format} onFormat={setFormat}
          onBack={() => { setPhoto(null); setStep('choose'); }} onDone={submit} maxSize={back ? [1000, 1000] : undefined} />
      ))}

      {step === 'done' && (
        <div className="scan-done" role="status">
          {sent && <img className="cover-sent" src={sent} alt={spine ? tr('Ta tranche recadrée') : back ? tr('Ton verso recadré') : tr('Ta jaquette recadrée')} />}
          {published ? (
            <>
              <h2>{tr('C’est en ligne !')}</h2>
              <p>{spine
                ? (hasCover ? tr('Ta tranche remplace l’ancienne.') : tr('Ta tranche est sur l’étagère et sur le côté du boîtier en 3D.'))
                : back
                ? (hasCover ? tr('Ton verso remplace l’ancien.') : tr('Ton verso est au dos du boîtier en 3D.'))
                : hasCover ? tr('Ta jaquette remplace l’ancienne sur la fiche.') : tr('Ta jaquette est sur la fiche.')}</p>
            </>
          ) : (
            <>
              <h2>{spine ? tr('Merci, ta tranche est envoyée !') : back ? tr('Merci, ton verso est envoyé !') : tr('Merci, ta jaquette est envoyée !')}</h2>
              <p>{back ? tr('Un modérateur va le vérifier. Tu suivras sa décision dans ') : tr('Un modérateur va la vérifier. Tu suivras sa décision dans ')}<Link to="/mes-propositions" onClick={onClose}>{tr('Mes propositions')}</Link>.</p>
            </>
          )}
          <button type="button" className="button button-primary" onClick={onClose}>{tr('Fermer')}</button>
        </div>
      )}

      {error && <p className="error">{error}</p>}
    </div>
  );
}

// Où poser les coins d'un verso PS1, selon ce que montre l'image
export function backFormatHint(format: BackFormat): string {
  return format === 'back'
    ? tr('Dos seul : pose les coins sur les plis, sans les tranches.')
    : format === 'back-spines'
      ? tr('Dos avec ses deux tranches : pose les coins aux bords de la feuille entière, tranches comprises. Les pointillés doivent tomber sur les plis : sinon, ajuste les coins. Les tranches apparaîtront sur les côtés du boîtier en 3D.')
      : tr('Sans cadre : les proportions des coins posés, telles quelles.');
}

// Où poser les coins d'une tranche
export function spineFormatHint(format: SpineFormat): string {
  return format === 'spine'
    ? tr('Pose les coins aux bords de la tranche imprimée (photo de la boîte fermée, ou de la feuille du verso), sans l’épaisseur du plastique. Tourne l’image si la tranche est couchée.')
    : tr('Sans cadre : les proportions des coins posés, telles quelles.');
}
