-- =====================================================================
-- Carte Mémoire · Trois fiches PS1 corrigées, vues en ajoutant les compilations PAL
-- Écrit à la main le 2026-12-02 (suite de 20261128103200_ps1_pal_compilations).
--
-- 1. « Wacky Races / Bugs Bunny & Taz: Time Busters » : la compilation 2 Games / 2 Jeux rangée
--    comme un jeu à part (élément Wikidata Q51554906, une seule version, vide : ni zone, ni pays,
--    ni code, ni image, ni exemplaire). Les deux boîtes sont désormais des versions de Wacky
--    Races reliées aux deux jeux (migration 20261128103200). La fiche est fusionnée dans Wacky
--    Races (merge_games, forcé : les deux éléments Wikidata diffèrent, celui de Wacky Races est
--    gardé) ; le ménage de fin de fusion efface sa version vide. Son adresse mène à Wacky Races.
-- 2. La fiche Tomb Raider portait trois versions d'autres Tomb Raider (codes de la même série
--    que les versions italienne et espagnole déjà rangées sur la bonne fiche) :
--      SLES-02239 « La Revelation Finale » (France)          → Tomb Raider: The Last Revelation
--      SLES-03333 « Sur les Traces de Lara Croft » (France)  → Tomb Raider: Chronicles
--      SLES-03334 « Die Chronik » (Allemagne)                → Tomb Raider: Chronicles
-- 3. Who Wants to Be a Millionaire 2nd Edition : la version PAL SLES-03589 (Hothouse Creations,
--    d'après PSX Data Center) était rangée sur la fiche du jeu américain de Jellyvision
--    (SCUS-94567, un autre jeu) ; elle rejoint la fiche du jeu de Hothouse, qui porte déjà la
--    version européenne et l'allemande (Wer wird Millionär 2. Edition). Le « (Europe) » ajouté
--    au titre de la boîte européenne est retiré (le titre de la fiche le garde, pour la
--    distinguer de celle de Jellyvision).
--    La 2nd Edition européenne n'ayant plus qu'une fiche, la compilation « 2 Games : Who Wants
--    to Be a Millionaire + 2nd Edition » (Royaume-Uni) est ajoutée comme les autres
--    (source : forum Gamopat, dossier « Tout savoir sur les jeux PS1 PAL », t68428, page 3 ;
--    faits seulement), sans image ni code produit.
-- Une version déplacée garde ses images, ses dates et les exemplaires des membres ; comme
-- move_release, ses liens « réédition de » et les signalements qui la visent sont défaits.
-- Rejouable : chaque étape ne fait rien si elle est déjà faite.
-- =====================================================================

-- 1. La compilation en fiche de jeu rejoint Wacky Races
do $$
declare
  v_keep bigint := (select id from public.game where slug = 'ps1/wacky-races');
  v_dup  bigint := (select id from public.game where slug = 'ps1/wacky-races-bugs-bunny-taz-time-busters');
begin
  if v_keep is null or v_dup is null then
    return;
  end if;
  perform public.merge_games(v_keep, v_dup, true);
  insert into public.game_slug_history (slug, game_id)
  values ('ps1/wacky-races-bugs-bunny-taz-time-busters', v_keep)
  on conflict (slug) do update set game_id = excluded.game_id;
end;
$$;

-- 2 et 3. Une version rangée sur la mauvaise fiche, retrouvée par son code, rejoint la bonne
create or replace function pg_temp.move_by_code(p_from text, p_code text, p_to text)
returns void
language plpgsql
as $$
declare
  v_release bigint;
  v_to      bigint := (select id from public.game where slug = p_to);
begin
  if v_to is null then
    return;
  end if;
  for v_release in
    select r.id from public.release r join public.game g on g.id = r.game_id
    where g.slug = p_from and r.product_code = p_code
  loop
    update public.release set reissue_of = null where reissue_of = v_release;
    update public.report set release_id = null where release_id = v_release;
    update public.release set game_id = v_to, reissue_of = null where id = v_release;
  end loop;
end;
$$;

select pg_temp.move_by_code('ps1/tomb-raider', 'SLES-02239', 'ps1/tomb-raider-the-last-revelation');
select pg_temp.move_by_code('ps1/tomb-raider', 'SLES-03333', 'ps1/tomb-raider-chronicles');
select pg_temp.move_by_code('ps1/tomb-raider', 'SLES-03334', 'ps1/tomb-raider-chronicles');
select pg_temp.move_by_code('ps1/who-wants-to-be-a-millionaire-2nd-edition', 'SLES-03589',
                            'ps1/who-wants-to-be-a-millionaire-2nd-edition-europe');
drop function pg_temp.move_by_code(text, text, text);

update public.release r set local_title = 'Who Wants to Be a Millionaire? 2nd Edition'
from public.game g
where g.id = r.game_id and g.slug = 'ps1/who-wants-to-be-a-millionaire-2nd-edition-europe'
  and r.local_title = 'Who Wants to Be a Millionaire? 2nd Edition (Europe)';

-- 3 (suite). 2 Games : Who Wants to Be a Millionaire + 2nd Edition (Royaume-Uni), avec la liste
-- de ses jeux dans la même instruction (contrainte différée)
with v(slugs, edition_type, edition_name, local_title, countries) as (values
  (array['ps1/who-wants-to-be-a-millionaire', 'ps1/who-wants-to-be-a-millionaire-2nd-edition-europe'],
    'compilation'::public.edition_type, '2 Games',
    '2 Games: Who Wants to Be a Millionaire? + Who Wants to Be a Millionaire? 2nd Edition', array['GB'])
),
prod as (
  select v.slugs, v.edition_type, v.edition_name, v.local_title, v.countries, g.id as game_id, p.id as platform_id,
    (select sum(coalesce((select max(r.media_count) from public.release r
                          where r.game_id = gx.id and r.platform_id = p.id and r.zone = 'PAL' and r.edition_type = 'standard'), 1))
     from unnest(v.slugs) s(slug) join public.game gx on gx.slug = s.slug) as media_count
  from v
  join public.game g on g.slug = v.slugs[1]
  cross join (select id from public.platform where short_name = 'PS1') p
  where (select count(*) from unnest(v.slugs) s(slug) join public.game gx on gx.slug = s.slug) = cardinality(v.slugs)
    and not exists (
      select 1 from public.release r
      where r.game_id = g.id and r.platform_id = p.id and r.zone = 'PAL'
        and r.edition_type = v.edition_type and r.local_title = v.local_title
    )
),
created as (
  insert into public.release (game_id, platform_id, local_title, zone, edition_type, edition_name, media_count, languages)
  select game_id, platform_id, local_title, 'PAL', edition_type, edition_name, media_count, '{}'
  from prod
  returning id, game_id, local_title
),
regions as (
  insert into public.release_region (release_id, region_id)
  select c.id, rg.id
  from created c
  join prod on prod.game_id = c.game_id and prod.local_title = c.local_title
  cross join lateral unnest(prod.countries) k(code)
  join public.region rg on rg.code = k.code
  returning release_id
)
insert into public.release_game (release_id, game_id, position)
select c.id, g.id, s.pos::smallint
from created c
join prod on prod.game_id = c.game_id and prod.local_title = c.local_title
cross join lateral unnest(prod.slugs) with ordinality s(slug, pos)
join public.game g on g.slug = s.slug;
