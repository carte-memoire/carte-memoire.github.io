-- =====================================================================
-- Carte Mémoire · Compilations : une version qui contient plusieurs jeux
-- =====================================================================
-- Une compilation (« 2 Jeux : Medal of Honor + Medal of Honor Underground », Play 4 Fun,
-- GTA collector…) est UNE version (public.release) : une seule boîte, un seul exemplaire dans
-- une collection. Décision de l'utilisateur le 2026-12-02 : cette version est reliée à
-- plusieurs jeux plutôt que d'être une fiche de jeu à part.
--
-- - public.release_game : la liste des jeux de la compilation, dans l'ordre de la boîte
--   (position 1, 2, 3…). Vide pour une version ordinaire. Quand elle existe, elle contient au
--   moins deux jeux, dont release.game_id.
-- - release.game_id reste le premier jeu de la compilation : la clé (id, game_id) des
--   rééditions, la collection, les images, l'adresse du jeu et tous les écrans qui lisent
--   release.game_id continuent de marcher sans changement.
-- - Clé primaire (release_id, position), et non (release_id, game_id) : PostgREST prend pour
--   table de liaison plusieurs-à-plusieurs une table dont les deux clés étrangères font partie
--   de la clé primaire ; il verrait alors deux chemins de game vers release et refuserait
--   toutes les lectures game → release du site (erreur PGRST201). L'unicité du jeu dans la
--   liste est gardée par une contrainte unique.
-- - Nouveau type d'édition 'compilation' (boîte vendue comme compilation : « 2 Jeux »,
--   Play 4 Fun, Velocity X3…). Ce n'est PAS lui qui fait d'une version une compilation, c'est
--   la liste des jeux : un collector (GTA) ou un pack avec accessoire (Dragon Ball Z et son
--   distributeur de cartes) gardent leur type et ont aussi une liste. Pourquoi pas 'bundle' :
--   'bundle' veut dire « pack avec un accessoire » (boîte propre au produit, affichée en format
--   libre, Multitap reconnu par son nom) ; la plupart des compilations PS1 PAL sont dans le
--   boîtier habituel (2 CD) et ne doivent pas en prendre les règles.
--   La nouvelle valeur n'est utilisée par aucune requête de ce fichier (une valeur d'enum
--   ajoutée ne peut pas servir dans la même transaction).
-- - Les fonctions qui listent ou comptent les versions d'un jeu (catalogue, recherche,
--   progression, séries, trophées, popularité, prix, échanges, profil public) comptent aussi
--   les compilations qui contiennent ce jeu : posséder « 2 Jeux : MoH + MoH Underground »,
--   c'est posséder les deux jeux.
-- - Fusion de deux jeux : le jeu gardé remplace le doublon dans les listes. Supprimer un jeu
--   qui fait partie de la compilation d'un autre jeu est refusé avec un message clair.
-- =====================================================================

alter type public.edition_type add value if not exists 'compilation';

create table public.release_game (
  release_id bigint not null references public.release (id) on delete cascade,
  game_id    bigint not null references public.game (id) on delete restrict,
  position   smallint not null check (position between 1 and 50),
  primary key (release_id, position),
  unique (release_id, game_id)
);
create index on public.release_game (game_id);
comment on table public.release_game is
  'Jeux d''une compilation, dans l''ordre de la boîte. Vide pour une version ordinaire ; sinon au moins deux jeux, dont release.game_id.';

grant select on public.release_game to anon, authenticated;
grant insert, update, delete on public.release_game to authenticated;
alter table public.release_game enable row level security;
create policy "Public read" on public.release_game
  for select to anon, authenticated using (true);
create policy "Moderators insert (MFA)" on public.release_game
  for insert to authenticated
  with check ((select private.is_moderator()) and (select private.is_aal2()));
create policy "Moderators update (MFA)" on public.release_game
  for update to authenticated
  using ((select private.is_moderator()) and (select private.is_aal2()))
  with check ((select private.is_moderator()) and (select private.is_aal2()));
create policy "Moderators delete (MFA)" on public.release_game
  for delete to authenticated
  using ((select private.is_moderator()) and (select private.is_aal2()));

-- Une liste vide, ou au moins deux jeux dont release.game_id (vérifié en fin de transaction :
-- on peut écrire la liste ligne par ligne)
create function private.check_release_game()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  rid  bigint;
  main bigint;
  n    int;
begin
  foreach rid in array array[case when tg_op <> 'INSERT' then old.release_id end,
                             case when tg_op <> 'DELETE' then new.release_id end] loop
    continue when rid is null;
    select r.game_id into main from public.release r where r.id = rid;
    continue when not found;  -- version supprimée : sa liste est partie avec elle
    select count(*) into n from public.release_game rg where rg.release_id = rid;
    if n = 1 then
      raise exception 'Une compilation contient au moins deux jeux (version %)', rid;
    elsif n > 1 and not exists (select 1 from public.release_game rg where rg.release_id = rid and rg.game_id = main) then
      raise exception 'Le jeu de la version % doit faire partie de la liste des jeux de la compilation', rid;
    end if;
  end loop;
  return null;
end;
$$;
create constraint trigger check_release_game after insert or update or delete on public.release_game
  deferrable initially deferred
  for each row execute function private.check_release_game();

-- Une compilation rattachée à un autre jeu (move_release, merge_games) : le nouveau jeu
-- remplace l'ancien dans la liste, à sa place ; s'il y était déjà, la liste ne change pas
-- (seul le jeu dont la fiche porte la version change)
create function private.sync_release_game()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.game_id is distinct from old.game_id
     and exists (select 1 from public.release_game rg where rg.release_id = new.id)
     and not exists (select 1 from public.release_game rg where rg.release_id = new.id and rg.game_id = new.game_id) then
    update public.release_game set game_id = new.game_id where release_id = new.id and game_id = old.game_id;
  end if;
  return new;
end;
$$;
create trigger sync_release_game before update of game_id on public.release
  for each row execute function private.sync_release_game();

-- Supprimer un jeu qui fait partie de la compilation d'un autre jeu : refusé (la compilation
-- perdrait un de ses jeux sans que personne ne le voie)
create function private.check_game_in_compilation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  select r.local_title into v_title
  from public.release_game rg
  join public.release r on r.id = rg.release_id
  where rg.game_id = old.id and r.game_id <> old.id
  order by r.id
  limit 1;
  if found then
    raise exception 'Ce jeu fait partie de la compilation « % » : retire-le d''abord de la compilation, ou fusionne-le avec sa fiche en double.', v_title;
  end if;
  return old;
end;
$$;
create trigger check_game_in_compilation before delete on public.game
  for each row execute function private.check_game_in_compilation();

-- ---------------------------------------------------------------------
-- Fonctions recopiées de leur dernière version, adaptées aux compilations. Repère commun :
-- « une version d'un jeu » = release.game_id = jeu OU le jeu est dans release_game.
-- ---------------------------------------------------------------------

-- (recopiée de 20261010191900_game_addresses.sql, puis adaptée)
create or replace function public.catalog_games(
  platform_code text default 'PS1',
  zone_code public.video_zone default null,
  first_letter text default null,
  family_code public.genre_family default null,
  release_year int default null,
  ownership text default null,
  search text default null,
  -- 'title', 'title_desc', 'date', 'date_desc', 'versions', 'added'
  sort_by text default 'title',
  page_number int default 1,
  page_size int default 50,
  -- 'japan' : studio japonais (avec la famille RPG : les JRPG) ; 'other' : studio d'un autre pays
  origin_filter text default null,
  -- Un studio : les jeux qu'il a développés, ou édités dans la zone choisie
  company_filter bigint default null,
  -- Une série (Final Fantasy, Resident Evil…)
  series_filter bigint default null
)
returns table (
  id bigint,
  title text,
  display_title text,
  release_date date,
  cover_path text,
  cover_other_zone boolean,
  releases jsonb,
  owned boolean,
  wanted boolean,
  total_count int,
  slug text
)
language sql
stable
set search_path = ''
as $$
  with params as (
    select
      (select p.id from public.platform p where p.short_name = platform_code) as pid,
      nullif(public.normalize_name(search), '') as k,
      lower(first_letter) as l,
      least(greatest(coalesce(page_size, 50), 1), 1000) as size,
      greatest(coalesce(page_number, 1), 1) as page
  ),
  -- Les versions de chaque jeu, puis les compilations d'un autre jeu qui le contiennent
  -- (member : elles comptent et se possèdent, mais ne donnent pas le titre du jeu)
  rel as (
    select r.id, r.game_id, false as member, r.local_title, r.local_title_key, r.product_code_key, r.edition_type,
           (select min(rr.release_date) from public.release_region rr where rr.release_id = r.id) as release_date
    from public.release r
    cross join params
    where (platform_code is null or r.platform_id = params.pid)
      and (zone_code is null or r.zone = zone_code)
    union all
    select r.id, rg.game_id, true, r.local_title, r.local_title_key, r.product_code_key, r.edition_type,
           (select min(rr.release_date) from public.release_region rr where rr.release_id = r.id)
    from public.release_game rg
    join public.release r on r.id = rg.release_id and rg.game_id <> r.game_id
    cross join params
    where (platform_code is null or r.platform_id = params.pid)
      and (zone_code is null or r.zone = zone_code)
  ),
  mine as (
    select c.release_id,
           bool_or(c.status = 'owned') as owned,
           bool_or(c.status = 'wanted') as wanted,
           (count(*) filter (where c.status = 'owned'))::int as copies,
           min(c.id) filter (where c.status = 'owned') as owned_item,
           min(c.id) filter (where c.status = 'wanted') as wanted_item
    from public.collection_item c
    where c.profile_id = (select auth.uid())
    group by c.release_id
  ),
  per_game as (
    select
      rel.game_id,
      (array_agg(rel.local_title order by (rel.edition_type = 'standard') desc, rel.id) filter (where not rel.member))[1] as local_title,
      (array_agg(rel.local_title_key order by (rel.edition_type = 'standard') desc, rel.id) filter (where not rel.member))[1] as local_key,
      min(rel.release_date) as release_date,
      count(*)::int as release_count,
      bool_or(coalesce(m.owned, false)) as owned,
      bool_or(coalesce(m.wanted, false)) as wanted,
      bool_or(params.k is not null and (rel.local_title_key like '%' || params.k || '%'
                                        or rel.product_code_key like '%' || params.k || '%')) as matches
    from rel
    cross join params
    left join mine m on m.release_id = rel.id
    group by rel.game_id
  ),
  filtered as (
    select
      g.id, g.title,
      case when zone_code is null then g.title else coalesce(pg.local_title, g.title) end as display_title,
      case when zone_code is null then g.title_key else coalesce(pg.local_key, g.title_key) end as display_key,
      -- Date de la zone ; sinon d'une autre zone sur la même console ; sinon la première
      -- sortie du jeu, seulement si elle suit le lancement de la console (pas la borne
      -- d'arcade ou la version d'une autre console, des années plus tôt)
      coalesce(
        pg.release_date,
        (select min(rr.release_date)
         from public.release r2
         join public.release_region rr on rr.release_id = r2.id
         where r2.game_id = g.id and (platform_code is null or r2.platform_id = params.pid)),
        case when g.first_release_date >= coalesce((select p.launch_date from public.platform p where p.id = params.pid), '-infinity')
             then g.first_release_date end
      ) as release_date,
      pg.release_count, g.created_at,
      pg.owned, pg.wanted
    from per_game pg
    join public.game g on g.id = pg.game_id
    cross join params
    where (params.k is null or pg.matches or g.title_key like '%' || params.k || '%')
      and (family_code is null or exists (
        select 1
        from public.game_genre gg
        join public.genre ge on ge.id = gg.genre_id
        where gg.game_id = g.id and family_code = any (ge.families)
      ))
      and (company_filter is null
           or exists (select 1 from public.game_developer gd where gd.game_id = g.id and gd.company_id = company_filter)
           or exists (
             select 1
             from public.release_company rc
             join public.release r3 on r3.id = rc.release_id
             where r3.game_id = g.id and rc.company_id = company_filter and rc.role = 'publisher'
               and (platform_code is null or r3.platform_id = params.pid)
               and (zone_code is null or r3.zone = zone_code)
           ))
      and (series_filter is null
           or exists (select 1 from public.game_series gs where gs.game_id = g.id and gs.series_id = series_filter))
      and (case origin_filter
             when 'japan' then public.origin(g) = 'JP'
             when 'other' then public.origin(g) <> 'JP'
             else true
           end)
      and (case ownership
             when 'owned' then pg.owned
             when 'missing' then not pg.owned
             when 'wanted' then pg.wanted
             else true
           end)
  ),
  paged as (
    select f.*, (count(*) over ())::int as total_count
    from filtered f
    cross join params
    where (params.l is null
           or (case when left(f.display_key, 1) ~ '[a-z]' then left(f.display_key, 1) else '#' end) = params.l)
      and (release_year is null or extract(year from f.release_date) = release_year)
    order by
      case when sort_by = 'date' then f.release_date end asc nulls last,
      case when sort_by = 'date_desc' then f.release_date end desc nulls last,
      case when sort_by = 'versions' then f.release_count end desc,
      case when sort_by = 'added' then f.created_at end desc,
      case when sort_by = 'added' then f.id end desc,
      case when sort_by = 'title_desc' then f.display_key end desc,
      f.display_key, f.display_title, f.id
    limit (select size from params)
    offset ((select page from params) - 1) * (select size from params)
  )
  select
    p.id,
    p.title,
    p.display_title,
    p.release_date,
    cov.path,
    cov.other_zone,
    (
      select jsonb_agg(jsonb_build_object(
               'id', r.id,
               'local_title', r.local_title,
               'product_code', r.product_code,
               'languages', r.languages,
               'box_country', (select rg.code from public.region rg where rg.id = r.box_region_id),
               'zone', r.zone,
               'edition_type', r.edition_type,
               'edition_name', r.edition_name,
               'platform', jsonb_build_object('short_name', pl.short_name),
               'owned', coalesce(m.owned, false),
               'wanted', coalesce(m.wanted, false),
               'copies', coalesce(m.copies, 0),
               'owned_item', m.owned_item,
               'wanted_item', m.wanted_item,
               -- Compilation d'un autre jeu qui contient celui-ci
               'compilation_of', case when r.game_id <> p.id then r.game_id end)
             order by r.zone, (r.game_id = p.id) desc, (r.edition_type = 'standard') desc, r.id)
      from public.release r
      join public.platform pl on pl.id = r.platform_id
      left join mine m on m.release_id = r.id
      where (r.game_id = p.id
             or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = p.id))
        and (platform_code is null or r.platform_id = (select pid from params))
        and (zone_code is null or r.zone = zone_code)
    ) as releases,
    p.owned,
    p.wanted,
    p.total_count,
    (select g.slug from public.game g where g.id = p.id)
  from paged p
  left join lateral (
    select i.path, (zone_code is not null and r.zone is distinct from zone_code) as other_zone
    from public.image i
    join public.release r on r.id = i.release_id
    where r.game_id = p.id
      and i.type = 'front'
      and (platform_code is null or r.platform_id = (select pid from params))
    order by (zone_code is null or r.zone = zone_code) desc, (r.edition_type = 'standard') desc,
             (r.zone = 'PAL') desc nulls last, r.id, i.id
    limit 1
  ) cov on true
  order by
    case when sort_by = 'date' then p.release_date end asc nulls last,
    case when sort_by = 'date_desc' then p.release_date end desc nulls last,
    case when sort_by = 'versions' then p.release_count end desc,
    case when sort_by = 'added' then p.created_at end desc,
    case when sort_by = 'added' then p.id end desc,
    case when sort_by = 'title_desc' then p.display_key end desc,
    p.display_key, p.display_title, p.id;
$$;

-- (recopiée de 20261125100000_search_numerals_aliases.sql, puis adaptée)
create or replace function public.search_games(search text, max_results int default 20, platform_code text default null)
returns table (
  id bigint,
  title text,
  first_release_date date,
  matched_title text,
  release_count int,
  cover_path text,
  matched_code text,
  slug text,
  platforms text[],
  approximate boolean
)
language sql
stable
set search_path = ''
as $$
  with raw as (
    -- La console écrite en toutes lettres ou détachée : « PlayStation 2 », « ps 2 » → ps2
    select regexp_replace(regexp_replace(regexp_replace(regexp_replace(
      lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(search, ''))),
      '\mplay\s*station\s*([2-5])\M', 'ps\1', 'g'),
      '\mplay\s*station\s*(1|one)\M', 'ps1', 'g'),
      '\mps\s+([1-5])\M', 'ps\1', 'g'),
      '\mplay\s*station\M', ' ', 'g') as s
  ),
  tokens as (
    select t.w, t.n
    from raw, regexp_split_to_table(raw.s, '\s+') with ordinality as t(w, n)
    where t.w <> ''
  ),
  -- Mots reconnus comme une console (abréviations sans risque de confusion avec un titre)
  aliases (alias, short_name) as (
    values ('ps1', 'PS1'), ('psx', 'PS1'), ('psone', 'PS1'), ('ps2', 'PS2'), ('ps3', 'PS3'),
           ('ps4', 'PS4'), ('ps5', 'PS5'), ('psp', 'PSP'), ('vita', 'PSV'), ('psvita', 'PSV'),
           ('n64', 'N64'), ('snes', 'SNES'), ('gba', 'GBA'), ('gbc', 'GBC'), ('nds', 'NDS'),
           ('3ds', '3DS'), ('x360', 'X360'), ('xbox360', 'X360'), ('wiiu', 'WIIU')
  ),
  -- Lettres et chiffres collés se lisent séparément : « ff7 » = « ff 7 », « mgs2 » = « mgs 2 »
  -- (un code produit reste entier : les morceaux sont recollés pour le chercher, plus bas)
  pieces as (
    select p.w, t.n * 100 + p.k as n
    from tokens t,
      regexp_split_to_table(
        regexp_replace(regexp_replace(public.normalize_name(t.w), '([a-z])([0-9])', '\1 \2', 'g'), '([0-9])([a-z])', '\1 \2', 'g'),
        ' ') with ordinality as p(w, k)
    where public.normalize_name(t.w) is not null
      and not exists (select 1 from aliases a where a.alias = public.normalize_name(t.w))
      and p.w <> ''
  ),
  -- Les numéros s'écrivent en chiffres ou en chiffres romains : « 7 » trouve « VII » et
  -- inversement (pas 1 ↔ I, qui trouverait presque tout)
  romans (arabic, roman) as (
    values ('2', 'ii'), ('3', 'iii'), ('4', 'iv'), ('5', 'v'), ('6', 'vi'), ('7', 'vii'), ('8', 'viii'),
           ('9', 'ix'), ('10', 'x'), ('11', 'xi'), ('12', 'xii'), ('13', 'xiii'), ('14', 'xiv'),
           ('15', 'xv'), ('16', 'xvi'), ('17', 'xvii'), ('18', 'xviii'), ('19', 'xix'), ('20', 'xx')
  ),
  -- Abréviations que les joueurs tapent pour les grandes séries
  abbreviations (abbr, expansion) as (
    values ('ff', 'finalfantasy'), ('ffx', 'finalfantasyx'), ('mgs', 'metalgearsolid'), ('mg', 'metalgear'),
           ('gta', 'grandtheftauto'), ('re', 'residentevil'), ('gt', 'granturismo'), ('ctr', 'crashteamracing'),
           ('kh', 'kingdomhearts'), ('dmc', 'devilmaycry'), ('sh', 'silenthill'), ('mk', 'mortalkombat'),
           ('tr', 'tombraider'), ('cod', 'callofduty'), ('moh', 'medalofhonor'), ('pes', 'proevolutionsoccer'),
           ('we', 'winningeleven'), ('dq', 'dragonquest'), ('sf', 'streetfighter'), ('soc', 'starocean'),
           ('thps', 'tonyhawksproskater'), ('nfs', 'needforspeed'), ('rr', 'ridgeracer'), ('sotn', 'symphonyofthenight'),
           ('dbz', 'dragonballz'), ('pop', 'princeofpersia')
  ),
  -- Chaque mot et ses équivalents (variants) ; pref et pref2 : ses formes probables dans un
  -- titre, numéro en chiffres romains (Final Fantasy VII) ou en chiffres (Resident Evil 4)
  words as (
    select pc.w, pc.n,
      coalesce(ab.expansion, ro.roman, pc.w) as pref,
      coalesce(ab.expansion, ra.arabic, pc.w) as pref2,
      array_remove(array[pc.w, ab.expansion, ro.roman, ra.arabic], null) as variants,
      array_remove(array['%' || pc.w || '%', '%' || ab.expansion || '%', '%' || ro.roman || '%', '%' || ra.arabic || '%'], null) as patterns
    from pieces pc
    left join abbreviations ab on ab.abbr = pc.w
    left join romans ro on ro.arabic = pc.w
    left join romans ra on ra.roman = pc.w
  ),
  -- Studios dont le nom contient chaque mot (calculés une fois, pas jeu par jeu)
  word_companies as (
    select wd.w, wd.n,
      array(
        select co.id from public.company co where length(wd.w) >= 3 and co.name_key like '%' || wd.w || '%'
      ) as companies
    from words wd
  ),
  -- Pour chaque mot, les jeux où il apparaît (titre, titre régional, studio) : un passage
  -- par table, puis on garde les jeux qui ont TOUS les mots
  word_games as (
    select wd.n, g.id as game_id from words wd join public.game g on g.title_key like any (wd.patterns)
    union
    select wd.n, r.game_id from words wd join public.release r on r.local_title_key like any (wd.patterns)
    union
    select wc.n, gd.game_id from word_companies wc join public.game_developer gd on gd.company_id = any(wc.companies)
    union
    select wc.n, r.game_id from word_companies wc
      join public.release_company rc on rc.company_id = any(wc.companies)
      join public.release r on r.id = rc.release_id
  ),
  q as (
    select
      (select string_agg(wd.w, '' order by wd.n) from words wd) as k,
      -- Le titre probable, abréviations développées et numéros en chiffres romains
      (select string_agg(wd.pref, '' order by wd.n) from words wd) as kp,
      (select string_agg(wd.pref2, '' order by wd.n) from words wd) as kp2,
      (select p.id from public.platform p where p.short_name = platform_code) as pid,
      (select array_agg(distinct p.id) from tokens t
         join aliases a on a.alias = public.normalize_name(t.w)
         join public.platform p on p.short_name = a.short_name) as pids
  ),
  -- Jeux candidats : tous les mots trouvés, ou le code produit
  exact as (
    select wg.game_id from word_games wg
    group by wg.game_id
    having count(distinct wg.n) = (select count(*) from words)
    union
    select r.game_id from q join public.release r
      on q.k ~ '[0-9]' and length(q.k) >= 4 and r.product_code_key like '%' || q.k || '%'
    union
    -- Compilations : le code de la boîte mène à chacun de ses jeux
    select rg.game_id from q join public.release r
      on q.k ~ '[0-9]' and length(q.k) >= 4 and r.product_code_key like '%' || q.k || '%'
      join public.release_game rg on rg.release_id = r.id
  ),
  -- Rien trouvé : les titres les plus proches (faute de frappe, mot mal orthographié),
  -- signalés comme approximatifs
  fuzzy as (
    select g.id as game_id
    from q, public.game g
    where not exists (select 1 from exact) and length(q.k) >= 4
      and extensions.similarity(g.title_key, q.kp) >= 0.3
    order by extensions.similarity(g.title_key, q.kp) desc
    limit 8
  ),
  candidates as (
    select game_id, false as approximate from exact
    union all
    select game_id, true from fuzzy
  )
  select
    g.id,
    g.title,
    g.first_release_date,
    coalesce(c.local_title, m.local_title, g.title) as matched_title,
    (select count(*)::int from public.release r
     where (r.game_id = g.id or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = g.id))
       and (q.pid is null or r.platform_id = q.pid)
       and (q.pids is null or r.platform_id = any(q.pids))) as release_count,
    -- Une jaquette : celle de la version trouvée par son code, sinon de la console demandée, puis européenne
    (
      select i.path
      from public.image i
      join public.release r on r.id = i.release_id
      where r.game_id = g.id and i.type = 'front'
      order by (r.id = c.release_id) desc nulls last,
               (r.platform_id = q.pid or r.platform_id = any(q.pids)) desc nulls last,
               (r.zone = 'PAL') desc nulls last, r.id, i.id
      limit 1
    ) as cover_path,
    c.product_code as matched_code,
    g.slug,
    -- Consoles du jeu (celles demandées seulement), de la plus ancienne à la plus récente
    (
      select array_agg(p.short_name order by p.launch_date nulls last, p.id)
      from public.platform p
      where exists (select 1 from public.release r where r.game_id = g.id and r.platform_id = p.id)
        and (q.pid is null or p.id = q.pid)
        and (q.pids is null or p.id = any(q.pids))
    ) as platforms,
    cd.approximate
  from q
  cross join candidates cd
  join public.game g on g.id = cd.game_id
  -- Version trouvée par son titre régional
  left join lateral (
    select r.local_title
    from public.release r
    where r.game_id = g.id
      and (q.pid is null or r.platform_id = q.pid)
      and (q.pids is null or r.platform_id = any(q.pids))
      and r.local_title_key like '%' || q.k || '%'
      and r.local_title_key is distinct from g.title_key
    order by length(r.local_title)
    limit 1
  ) m on true
  -- Version trouvée par son code produit (seulement si le texte contient un chiffre)
  left join lateral (
    select r.id as release_id, r.product_code, r.local_title
    from public.release r
    where (r.game_id = g.id or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = g.id))
      and (q.pid is null or r.platform_id = q.pid)
      and (q.pids is null or r.platform_id = any(q.pids))
      and q.k ~ '[0-9]' and length(q.k) >= 4
      and r.product_code_key like '%' || q.k || '%'
    order by (r.product_code_key = q.k) desc, (r.product_code_key like q.k || '%') desc, r.product_code
    limit 1
  ) c on true
  where length(q.k) >= 2
    -- Console inconnue : aucun résultat plutôt que tous les jeux
    and (platform_code is null or q.pid is not null)
    and (q.pid is null or exists (
      select 1 from public.release r where r.game_id = g.id and r.platform_id = q.pid
    ))
    and (q.pids is null or exists (
      select 1 from public.release r where r.game_id = g.id and r.platform_id = any(q.pids)
    ))
  order by
    (public.normalize_name(c.product_code) = q.k) desc nulls last,
    (c.release_id is not null) desc,
    (g.title_key in (q.k, q.kp, q.kp2)) desc,
    (g.title_key like q.k || '%' or g.title_key like q.kp || '%' or g.title_key like q.kp2 || '%') desc,
    (g.title_key like '%' || q.k || '%' or g.title_key like '%' || q.kp || '%' or g.title_key like '%' || q.kp2 || '%') desc,
    (select count(*) from words wd where g.title_key like any (wd.patterns)) desc,
    greatest(extensions.similarity(g.title_key, q.kp), extensions.similarity(g.title_key, q.kp2)) desc,
    g.title
  limit least(greatest(coalesce(max_results, 20), 1), 50);
$$;

-- (recopiée de 20261010180000_game_origin.sql, puis adaptée)
create or replace function public.collection_progress(
  platform_code text default 'PS1',
  zone_code public.video_zone default null,
  origin_filter text default null
)
returns table (scope text, code text, total int, owned int, wanted int)
language sql
stable
set search_path = ''
as $$
  with params as (
    select (select p.id from public.platform p where p.short_name = platform_code) as pid
  ),
  mine as (
    select c.release_id,
           bool_or(c.status = 'owned') as owned,
           bool_or(c.status = 'wanted') as wanted
    from public.collection_item c
    where c.profile_id = (select auth.uid())
    group by c.release_id
  ),
  every_zone as (
    select r.game_id, r.zone,
           bool_or(coalesce(m.owned, false)) as owned,
           bool_or(coalesce(m.wanted, false)) as wanted
    -- Les versions de chaque jeu, et les compilations qui le contiennent
    from (select r.id, r.game_id, r.zone, r.platform_id from public.release r
          union all
          select r.id, rg.game_id, r.zone, r.platform_id from public.release_game rg
          join public.release r on r.id = rg.release_id and rg.game_id <> r.game_id) r
    cross join params
    left join mine m on m.release_id = r.id
    where platform_code is null or r.platform_id = params.pid
    group by r.game_id, r.zone
  ),
  origins as (
    select g.id as game_id,
           case when public.origin(g) is null then 'unknown'
                when public.origin(g) = 'JP' then 'japan'
                else 'other' end as origin
    from public.game g
    where g.id in (select ez.game_id from every_zone ez)
  ),
  game_zone as (
    select ez.*
    from every_zone ez
    join origins o on o.game_id = ez.game_id
    where origin_filter is null or o.origin = origin_filter
  ),
  game_all as (
    select gz.game_id, bool_or(gz.owned) as owned, bool_or(gz.wanted) as wanted
    from game_zone gz
    group by gz.game_id
  ),
  scoped as (
    select ga.game_id, ga.owned, ga.wanted from game_all ga where zone_code is null
    union all
    select gz.game_id, gz.owned, gz.wanted from game_zone gz where gz.zone = zone_code
  ),
  -- Un jeu compte une fois par famille, même si plusieurs de ses genres y mènent
  scoped_family as (
    select distinct s.game_id, f.family, s.owned, s.wanted
    from scoped s
    join public.game_genre gg on gg.game_id = s.game_id
    join public.genre ge on ge.id = gg.genre_id
    cross join lateral unnest(ge.families) as f(family)
  ),
  -- Jeux de la zone choisie, toutes origines confondues
  zone_games as (
    select ez.game_id, bool_or(ez.owned) as owned, bool_or(ez.wanted) as wanted
    from every_zone ez
    where zone_code is null or ez.zone = zone_code
    group by ez.game_id
  )
  select 'zone', 'all', count(*)::int,
         (count(*) filter (where ga.owned))::int, (count(*) filter (where ga.wanted))::int
  from game_all ga
  union all
  select 'zone', gz.zone::text, count(*)::int,
         (count(*) filter (where gz.owned))::int, (count(*) filter (where gz.wanted))::int
  from game_zone gz
  where gz.zone is not null
  group by gz.zone
  union all
  select 'family', sf.family::text, count(*)::int,
         (count(*) filter (where sf.owned))::int, (count(*) filter (where sf.wanted))::int
  from scoped_family sf
  group by sf.family
  union all
  select 'family', 'known', count(*)::int,
         (count(*) filter (where k.owned))::int, (count(*) filter (where k.wanted))::int
  from (select distinct sf.game_id, sf.owned, sf.wanted from scoped_family sf) k
  union all
  select 'origin', o.origin, count(*)::int,
         (count(*) filter (where zg.owned))::int, (count(*) filter (where zg.wanted))::int
  from zone_games zg
  join origins o on o.game_id = zg.game_id
  group by o.origin;
$$;

-- (recopiée de 20261010190500_public_collections_series.sql, puis adaptée)
create or replace function public.collection_series_progress(platform_code text default 'PS1', zone_code public.video_zone default null)
returns table (series_id bigint, name text, total int, owned int)
language sql
stable
set search_path = ''
as $$
  with params as (
    select (select p.id from public.platform p where p.short_name = platform_code) as pid
  ),
  games as (
    select distinct gs.series_id, gs.game_id
    from public.game_series gs
    join (select r.id, r.game_id, r.zone, r.platform_id from public.release r
          union all
          select r.id, rg.game_id, r.zone, r.platform_id from public.release_game rg
          join public.release r on r.id = rg.release_id and rg.game_id <> r.game_id) r on r.game_id = gs.game_id
    cross join params
    where (platform_code is null or r.platform_id = params.pid)
      and (zone_code is null or r.zone = zone_code)
  ),
  mine as (
    select distinct r.game_id
    from public.collection_item c
    join (select r.id, r.game_id, r.zone, r.platform_id from public.release r
          union all
          select r.id, rg.game_id, r.zone, r.platform_id from public.release_game rg
          join public.release r on r.id = rg.release_id and rg.game_id <> r.game_id) r on r.id = c.release_id
    cross join params
    where c.profile_id = (select auth.uid()) and c.status = 'owned'
      and (platform_code is null or r.platform_id = params.pid)
      and (zone_code is null or r.zone = zone_code)
  )
  select s.id, s.name, count(*)::int, (count(*) filter (where g.game_id in (select game_id from mine)))::int
  from games g
  join public.series s on s.id = g.series_id
  group by s.id, s.name
  having count(*) >= 2 and count(*) filter (where g.game_id in (select game_id from mine)) > 0
  order by (count(*) filter (where g.game_id in (select game_id from mine)))::numeric / count(*) desc, count(*) desc, s.name;
$$;

-- (recopiée de 20261010190500_public_collections_series.sql, puis adaptée)
create or replace function public.game_popularity(target_game bigint)
returns table (release_id bigint, owners int, seekers int)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id,
         (count(distinct c.profile_id) filter (where c.status = 'owned'))::int,
         (count(distinct c.profile_id) filter (where c.status = 'wanted'))::int
  from public.release r
  left join public.collection_item c on c.release_id = r.id
  where r.game_id = target_game
     or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = target_game)
  group by grouping sets ((r.id), ());
$$;

-- (recopiée de 20261010190500_public_collections_series.sql, puis adaptée)
create or replace function public.public_profile(member text)
returns table (
  username text, avatar text, member_since date, is_public boolean, is_me boolean,
  owned_games int, owned_copies int, complete_copies int, sealed_copies int, wanted_games int, offered int
)
language sql
stable
security definer
set search_path = ''
as $$
  with p as (
    select pr.* from public.profile pr where lower(pr.username) = lower(member)
  ),
  visible as (
    select p.id from p where p.public_collection or p.id = (select auth.uid())
  ),
  items as (
    select c.*, r.game_id,
           -- Les jeux de l'exemplaire : tous ceux d'une compilation
           coalesce((select array_agg(rg.game_id) from public.release_game rg where rg.release_id = r.id),
                    array[r.game_id]) as games
    from public.collection_item c
    join public.release r on r.id = c.release_id
    where c.profile_id in (select id from visible)
  )
  select p.username, p.avatar, p.created_at::date, p.public_collection, coalesce(p.id = (select auth.uid()), false),
         case when exists (select 1 from visible) then (select count(distinct g)::int from items, unnest(items.games) g where status = 'owned') end,
         case when exists (select 1 from visible) then (select count(*)::int from items where status = 'owned') end,
         case when exists (select 1 from visible) then (select count(*)::int from items where status = 'owned' and has_box and has_manual and has_media) end,
         case when exists (select 1 from visible) then (select count(*)::int from items where status = 'owned' and condition = 'sealed') end,
         case when exists (select 1 from visible) then (select count(distinct g)::int from items, unnest(items.games) g where status = 'wanted') end,
         case when exists (select 1 from visible) then (select count(*)::int from items where status = 'owned' and trade_status is not null) end
  from p;
$$;

-- (recopiée de 20261010191600_trophies.sql, puis adaptée)
create or replace function public.trophy_stats(member text default null)
returns table (
  owned_games int,        -- jeux différents possédés (toutes consoles)
  complete_copies int,    -- exemplaires complets (boîte + notice + disque)
  sealed_copies int,      -- exemplaires neufs sous blister
  priced_copies int,      -- exemplaires dont le prix d'achat est noté
  reissue_copies int,     -- rééditions possédées (Platinum, Greatest Hits…)
  japan_games int,        -- jeux possédés en version japonaise
  zones int,              -- zones représentées (Japon, Amérique, Europe)
  consoles int,           -- consoles représentées
  families int,           -- familles de genres représentées
  jrpg_games int,         -- RPG de studios japonais possédés
  complete_series int,    -- séries (3 jeux ou plus) dont tous les jeux sont possédés
  best_share numeric,     -- meilleure part du catalogue d'une console dans une zone (0 à 1)
  best_share_platform text,
  best_share_zone public.video_zone,
  wanted_games int,       -- jeux dans la liste de recherche
  offered_copies int,     -- exemplaires à échanger ou à vendre
  contributions int,      -- propositions acceptées par les modérateurs
  barcodes int            -- codes-barres associés à une version
)
language sql
stable
security definer
set search_path = ''
as $$
  with who as (
    select p.id
    from public.profile p
    where (member is null and p.id = (select auth.uid()))
       or (member is not null and lower(p.username) = lower(member)
           and (p.public_collection or p.id = (select auth.uid())))
  ),
  items as (
    select c.status, c.condition, c.has_box, c.has_manual, c.has_media, c.purchase_price, c.trade_status,
           r.game_id, r.zone, r.platform_id, r.edition_type,
           -- Les jeux de l'exemplaire : tous ceux d'une compilation
           coalesce((select array_agg(rg.game_id) from public.release_game rg where rg.release_id = r.id),
                    array[r.game_id]) as games
    from public.collection_item c
    join public.release r on r.id = c.release_id
    where c.profile_id = (select id from who)
  ),
  owned as (select * from items where status = 'owned'),
  owned_games as (select distinct g as game_id from owned, unnest(owned.games) g),
  owned_families as (
    select distinct f.family
    from owned_games og
    join public.game_genre gg on gg.game_id = og.game_id
    join public.genre ge on ge.id = gg.genre_id
    cross join lateral unnest(ge.families) as f(family)
  ),
  jrpg as (
    select distinct g.id
    from owned_games og
    join public.game g on g.id = og.game_id
    join public.game_genre gg on gg.game_id = g.id
    join public.genre ge on ge.id = gg.genre_id
    where 'rpg' = any (ge.families) and public.origin(g) = 'JP'
  ),
  series_done as (
    select gs.series_id
    from public.game_series gs
    group by gs.series_id
    having count(*) >= 3
       and count(*) = count(*) filter (where gs.game_id in (select game_id from owned_games))
  ),
  -- Part du catalogue : comme la progression de Ma collection (un jeu compte
  -- dans une zone s'il y a une version) ; consoles et zones d'au moins 100 jeux
  catalog as (
    select r.platform_id, r.zone, count(distinct r.game_id) as total
    from (select r.game_id, r.zone, r.platform_id from public.release r
          union all
          select rg.game_id, r.zone, r.platform_id from public.release_game rg
          join public.release r on r.id = rg.release_id and rg.game_id <> r.game_id) r
    where r.zone is not null
    group by r.platform_id, r.zone
    having count(distinct r.game_id) >= 100
  ),
  mine as (
    select platform_id, zone, count(distinct g) as owned
    from owned, unnest(owned.games) g
    where zone is not null
    group by platform_id, zone
  ),
  best as (
    select m.platform_id, m.zone, m.owned::numeric / c.total as share
    from mine m
    join catalog c on c.platform_id = m.platform_id and c.zone = m.zone
    order by share desc, c.total desc
    limit 1
  )
  select
    (select count(*)::int from owned_games),
    (select count(*)::int from owned where has_box and has_manual and has_media),
    (select count(*)::int from owned where condition = 'sealed'),
    (select count(*)::int from owned where purchase_price is not null),
    (select count(*)::int from owned where edition_type = 'reissue'),
    (select count(distinct g)::int from owned, unnest(owned.games) g where zone = 'NTSC-J'),
    (select count(distinct zone)::int from owned where zone in ('NTSC-J', 'NTSC-U', 'PAL')),
    (select count(distinct platform_id)::int from owned),
    (select count(*)::int from owned_families),
    (select count(*)::int from jrpg),
    (select count(*)::int from series_done),
    coalesce((select round(share, 4) from best), 0),
    (select pl.short_name from best join public.platform pl on pl.id = best.platform_id),
    (select zone from best),
    (select count(distinct g)::int from items, unnest(items.games) g where status = 'wanted'),
    (select count(*)::int from owned where trade_status is not null),
    (select count(*)::int from public.submission s where s.author_id = (select id from who) and s.status = 'approved'),
    (select count(*)::int from public.release_barcode b where b.added_by = (select id from who))
  where exists (select 1 from who);
$$;

-- (recopiée de 20261010191500_price_medians.sql, puis adaptée)
create or replace function public.release_prices(target_game bigint)
returns table (release_id bigint, category text, members int, median numeric, low numeric, high numeric)
language sql
stable
security definer
set search_path = ''
as $$
  select s.release_id, s.category, s.members,
         case when s.members >= 5 then round(s.median::numeric) end,
         case when s.members >= 8 then round(s.low::numeric) end,
         case when s.members >= 8 then round(s.high::numeric) end
  from private.price_stats s
  join public.release r on r.id = s.release_id
  where r.game_id = target_game
     or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = target_game);
$$;

-- (recopiée de 20261128101700_trade_matches.sql, puis adaptée)
create or replace function public.trade_offers(p_game bigint)
returns table (
  release_id bigint, member text, avatar text, is_me boolean, trade_status public.trade_status,
  condition public.item_condition, has_box boolean, has_manual boolean, has_media boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, p.username, p.avatar, coalesce(p.id = (select auth.uid()), false), c.trade_status,
         c.condition, c.has_box, c.has_manual, c.has_media
  from public.collection_item c
  join public.release r on r.id = c.release_id
  join public.profile p on p.id = c.profile_id
  where (r.game_id = p_game
         or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = p_game))
    and c.status = 'owned' and c.trade_status is not null
    and (p.public_collection or p.id = (select auth.uid()))
  order by r.id, lower(p.username), c.id;
$$;

-- (recopiée de 20261128101700_trade_matches.sql, puis adaptée)
create or replace function public.trade_matches()
returns table (
  offer_id bigint, release_id bigint, game_id bigint, game_title text, game_slug text, local_title text,
  platform text, zone public.video_zone, edition_type public.edition_type, edition_name text, cover_path text,
  same_release boolean, member text, avatar text, trade_contact text, trade_status public.trade_status,
  condition public.item_condition, has_box boolean, has_manual boolean, has_media boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with wanted as (
    -- Une compilation recherchée : chacun de ses jeux
    select c.release_id, r.game_id, r.platform_id
    from public.collection_item c
    join (select r.id, r.game_id, r.platform_id from public.release r
          union all
          select r.id, rg.game_id, r.platform_id from public.release_game rg
          join public.release r on r.id = rg.release_id and rg.game_id <> r.game_id) r on r.id = c.release_id
    where c.profile_id = (select auth.uid()) and c.status = 'wanted'
  )
  select c.id, r.id, g.id, g.title, g.slug, r.local_title, pl.short_name, r.zone, r.edition_type, r.edition_name,
         coalesce(
           (select i.path from public.image i where i.release_id = r.id and i.type = 'front' order by i.id limit 1),
           (select i.path from public.image i join public.release r2 on r2.id = i.release_id
            where r2.game_id = g.id and r2.platform_id = r.platform_id and i.type = 'front'
            order by (r2.zone = r.zone) desc nulls last, (r2.edition_type = 'standard') desc, r2.id, i.id limit 1)
         ),
         exists (select 1 from wanted w where w.release_id = r.id),
         p.username, p.avatar, p.trade_contact, c.trade_status, c.condition, c.has_box, c.has_manual, c.has_media
  from public.collection_item c
  join public.release r on r.id = c.release_id
  join public.game g on g.id = r.game_id
  join public.platform pl on pl.id = r.platform_id
  join public.profile p on p.id = c.profile_id
  where c.status = 'owned' and c.trade_status is not null
    and p.public_collection and p.id <> (select auth.uid())
    -- Même jeu, ou une compilation proposée qui contient un jeu recherché
    and exists (select 1 from wanted w
                where w.platform_id = r.platform_id
                  and (w.game_id = r.game_id
                       or exists (select 1 from public.release_game rg where rg.release_id = r.id and rg.game_id = w.game_id)))
  order by exists (select 1 from wanted w where w.release_id = r.id) desc, g.title_key, r.id, lower(p.username), c.id;
$$;

-- (recopiée de 20261102120100_ps2_duplicates.sql, puis adaptée)
create or replace function public.merge_games(keep_id bigint, duplicate_id bigint, force boolean default false)
returns void
language plpgsql
set search_path = ''
as $$
declare
  dup public.game;
begin
  -- Sans utilisateur connecté, c'est une migration ou un script serveur
  -- (les visiteurs n'ont pas le droit d'appeler la fonction).
  if (select auth.uid()) is not null
     and not ((select private.is_moderator()) and (select private.is_aal2())) then
    raise exception 'Seuls les modérateurs, en double authentification, peuvent fusionner des fiches';
  end if;
  if keep_id = duplicate_id then
    raise exception 'Impossible de fusionner un jeu avec lui-même';
  end if;

  select * into dup from public.game where id = duplicate_id;
  if not found or not exists (select 1 from public.game where id = keep_id) then
    raise exception 'Jeu introuvable';
  end if;
  if not force and exists (
    select 1 from public.game k
    where k.id = keep_id and k.wikidata_id is not null
      and dup.wikidata_id is not null and k.wikidata_id <> dup.wikidata_id
  ) then
    raise exception 'Ces deux jeux ont des identifiants Wikidata différents : ce sont sans doute deux jeux distincts';
  end if;

  insert into public.game_developer (game_id, company_id)
  select keep_id, company_id from public.game_developer where game_id = duplicate_id
  on conflict do nothing;
  insert into public.game_genre (game_id, genre_id)
  select keep_id, genre_id from public.game_genre where game_id = duplicate_id
  on conflict do nothing;
  insert into public.game_series (game_id, series_id)
  select keep_id, series_id from public.game_series where game_id = duplicate_id
  on conflict do nothing;

  -- Compilations : le jeu gardé remplace le doublon dans la liste des jeux (une seule fois) ;
  -- une liste réduite à un seul jeu n'est plus une compilation
  delete from public.release_game a
  where a.game_id = duplicate_id
    and exists (select 1 from public.release_game b where b.release_id = a.release_id and b.game_id = keep_id);
  update public.release_game set game_id = keep_id where game_id = duplicate_id;
  delete from public.release_game a
  where (select count(*) from public.release_game b where b.release_id = a.release_id) = 1;

  update public.release set game_id = keep_id where game_id = duplicate_id;
  perform private.relink_submissions(duplicate_id, keep_id);
  delete from public.game where id = duplicate_id;

  update public.game k set
    wikidata_id             = coalesce(k.wikidata_id, dup.wikidata_id),
    summary                 = coalesce(k.summary, dup.summary),
    origin_country          = coalesce(k.origin_country, dup.origin_country),
    first_release_precision = case when k.first_release_date is null then dup.first_release_precision else k.first_release_precision end,
    first_release_date      = coalesce(k.first_release_date, dup.first_release_date)
  where k.id = keep_id;

  delete from public.release r
  where r.game_id = keep_id and r.zone is null and r.product_code is null and r.edition_type = 'standard'
    and not exists (select 1 from public.image i where i.release_id = r.id)
    and not exists (select 1 from public.collection_item c where c.release_id = r.id)
    and not exists (select 1 from public.release_region rr where rr.release_id = r.id and rr.release_date is not null)
    and not exists (select 1 from public.release x where x.reissue_of = r.id)
    and exists (select 1 from public.release o where o.game_id = keep_id and o.id <> r.id);
end;
$$;
