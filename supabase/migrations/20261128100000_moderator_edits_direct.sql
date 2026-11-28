-- =====================================================================
-- Les modifications d'un modérateur ne passent plus par la modération
--
-- Un modérateur qui utilisait « Suggérer une correction » ou « Proposer un résumé » sur
-- une fiche voyait sa proposition partir dans la file d'attente, comme celle d'un membre :
-- il devait ensuite l'accepter lui-même. Désormais, envoyée par un modérateur en double
-- authentification (les mêmes conditions que pour accepter une proposition,
-- review_submission), elle est appliquée tout de suite et acceptée d'office, à son nom
-- (« Appliquée directement : modérateur »). Elle reste dans l'historique, annulable.
-- Les jaquettes proposées par un modérateur sont publiées par le site lui-même
-- (CoverProposal.tsx) : le stockage des images ne se manipule pas en SQL.
--
-- Fonction recopiée de 20261102120900_corrections.sql (membre de confiance), avec le
-- modérateur et le résumé en plus.
-- =====================================================================

create or replace function private.apply_trusted_correction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  -- La proposition vient de la session en cours (règle « Create a submission » :
  -- author_id = auth.uid()), donc ces vérifications portent bien sur son auteur
  v_moderator boolean := new.author_id = (select auth.uid())
    and (select private.is_moderator()) and (select private.is_aal2());
begin
  if new.action <> 'update' or new.status <> 'pending' or new.target not in ('game', 'release') then
    return null;
  end if;

  -- Correction champ par champ : modérateur, ou membre de confiance
  if new.data ? 'changes' then
    if v_moderator then
      perform private.apply_correction(new.id);
      update public.submission
      set status = 'approved', moderator_id = new.author_id,
          review_note = 'Appliquée directement : modérateur', reviewed_at = now()
      where id = new.id;
    elsif exists (select 1 from public.profile p where p.id = new.author_id and p.trusted)
          and (select private.mfa_satisfied()) then
      perform private.apply_correction(new.id);
      update public.submission
      set status = 'approved', review_note = 'Appliquée directement : membre de confiance', reviewed_at = now()
      where id = new.id;
    end if;
    return null;
  end if;

  -- Résumé d'un jeu, écrit par un modérateur : il remplace l'ancien, qui n'est plus
  -- attribué à Wikipédia (comme à l'acceptation, review_submission)
  if v_moderator and new.target = 'game' and new.data ? 'summary' then
    update public.game
    set summary = trim(new.data ->> 'summary'), summary_source = null
    where id = new.target_id;
    if not found then
      return null; -- jeu disparu entre-temps : la proposition reste en attente
    end if;
    update public.submission
    set status = 'approved', moderator_id = new.author_id,
        review_note = 'Appliquée directement : modérateur', reviewed_at = now(), created_game_id = new.target_id
    where id = new.id;
  end if;
  return null;
end;
$$;
revoke execute on function private.apply_trusted_correction() from public, anon, authenticated;
