-- =====================================================================
-- Carte Mémoire · Asteroids PlayStation : le Power Pack sur la bonne fiche
-- Écrit à la main le 2026-12-02 (suite de 20261128103000_ps1_pal_special_editions).
--
-- En ligne, une seule fiche Asteroids est sur PlayStation (adresse ps1/asteroids) : elle porte
-- les cinq versions Redump (SLES-01418, SLUS-00773, SLES-01468, SLES-01469, SLES-01470) et,
-- depuis la migration 20261128103000, le pack « Power Pack ». La fiche de l'élément Wikidata
-- Q51000295 (l'Asteroids d'Activision, 1998) n'y existe que sur Game Boy Color (gbc/asteroids).
--
-- Une base reconstruite à partir des seules migrations (celle des tests) a gardé de l'import
-- Wikidata PS1 une version PlayStation vide sur la fiche Q51000295 : cette fiche y prend
-- l'adresse ps1/asteroids, et celle des versions Redump ps1/asteroids-1998. Le Power Pack,
-- rattaché par l'adresse, y tombait sur la mauvaise fiche, à côté de cette version vide
-- (contrôle « plus de version vide à côté de vraies versions » en échec).
--
-- Seulement si cette situation existe (la base en ligne ne change pas) :
--   1. le Power Pack rejoint la fiche qui porte SLES-01418 ;
--   2. la version PlayStation vide de l'autre fiche est retirée (notée dans le journal des
--      suppressions, comme celles de 20261102120200_empty_versions) ;
--   3. les adresses deviennent celles d'en ligne : ps1/asteroids pour la fiche des versions
--      PlayStation (son ancienne adresse ps1/asteroids-1998 reste valable), gbc/asteroids pour
--      l'autre, qui n'est plus que sur Game Boy Color.
-- Rejouable : ne fait rien si c'est déjà fait.
-- =====================================================================

do $$
declare
  v_ps1   bigint := (select id from public.platform where short_name = 'PS1');
  v_keep  bigint;  -- la fiche des versions Redump PlayStation
  v_ghost bigint;  -- la fiche Q51000295, avec sa version PlayStation de l'import Wikidata
begin
  select r.game_id into v_keep from public.release r
  where r.platform_id = v_ps1 and r.product_code = 'SLES-01418';
  select g.id into v_ghost from public.game g
  where g.wikidata_id = 'Q51000295' and g.id <> v_keep
    and exists (select 1 from public.release r where r.game_id = g.id and r.platform_id = v_ps1);
  if v_keep is null or v_ghost is null then
    return;
  end if;

  -- 1. Le Power Pack rejoint la fiche des versions PlayStation
  update public.release set game_id = v_keep
  where game_id = v_ghost and platform_id = v_ps1 and edition_type = 'bundle' and edition_name = 'Power Pack';

  -- 2. La version PlayStation vide de l'import Wikidata est retirée
  with gone as (
    select r.* from public.release r
    where r.game_id = v_ghost and r.platform_id = v_ps1
      and r.zone is null and r.product_code is null and r.edition_type = 'standard' and r.edition_name is null
      and not exists (select 1 from public.image i where i.release_id = r.id)
      and not exists (select 1 from public.collection_item c where c.release_id = r.id)
      and not exists (select 1 from public.release_region rr where rr.release_id = r.id and rr.release_date is not null)
      and not exists (select 1 from public.release_barcode b where b.release_id = r.id)
      and not exists (select 1 from public.release x where x.reissue_of = r.id)
      and not exists (select 1 from public.release_game rg where rg.release_id = r.id)
      and not exists (select 1 from public.submission s where s.created_release_id = r.id
                      or (s.target = 'image' and s.target_id = r.id))
  ),
  journal as (
    insert into public.catalog_deletion (kind, object_id, title, details, reason, deleted_by)
    select 'release', g.id, g.local_title,
           jsonb_build_object('game_id', g.game_id, 'zone', null, 'product_code', null, 'edition', 'standard', 'images', 0),
           'Version vide en double (import Wikidata), les versions PlayStation d''Asteroids sont sur l''autre fiche Asteroids', null
    from gone g
    returning object_id
  )
  delete from public.release r using journal j where r.id = j.object_id;

  -- 3. Les adresses d'en ligne, si cette fiche n'est plus du tout sur PlayStation
  if exists (select 1 from public.release r where r.game_id = v_ghost and r.platform_id = v_ps1) then
    return;
  end if;
  if (select slug from public.game where id = v_ghost) = 'ps1/asteroids'
     and (select slug from public.game where id = v_keep) = 'ps1/asteroids-1998'
     and not exists (select 1 from public.game where slug = 'gbc/asteroids')
     and not exists (select 1 from public.game_slug_history where slug = 'gbc/asteroids' and game_id <> v_ghost) then
    update public.game set slug = 'gbc/asteroids' where id = v_ghost;
    delete from public.game_slug_history where slug in ('gbc/asteroids', 'ps1/asteroids');
    insert into public.game_slug_history (slug, game_id) values ('ps1/asteroids-1998', v_keep)
    on conflict (slug) do update set game_id = excluded.game_id;
    update public.game set slug = 'ps1/asteroids' where id = v_keep;
  end if;
end;
$$;
