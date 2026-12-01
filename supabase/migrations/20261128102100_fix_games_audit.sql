-- =====================================================================
-- Carte Mémoire · Audit des données des jeux (1er décembre 2026)
--
-- 1. « BurgerTime Deluxe » (Game Boy, 1991) avait déjà sa fiche (Wikidata Q122575363), mais ses
--    trois versions étaient aussi sous « BurgerTime » (1982) : elles rejoignent leur fiche (les
--    versions de même zone n'en font qu'une) et le titre reprend sa graphie, « BurgerTime Deluxe ».
-- 2. « Monopoly » (1991, Q28452235, élément Wikidata de la seule NES) regroupait les adaptations
--    Game Boy, Game Boy Color, Mega Drive et Super Nintendo, qui sont d'autres jeux : une fiche par
--    console. Sur Super Nintendo, la fiche Q11344455 est le Monopoly de Tomy sorti seulement au
--    Japon en 1993 (Wikipédia japonaise et anglaise : un autre jeu que celui de Parker Brothers,
--    1992) : la version américaine qu'elle portait rejoint la nouvelle fiche Super Nintendo, et
--    « Monopoly (Japanese game) », son double, est réuni avec elle.
-- 3. Le même jeu en deux fiches sur la même console : souvent une fiche NES rattachée à l'élément
--    Wikidata du jeu d'origine (ordinateur, arcade) ou d'un autre jeu (Head On, Uridium, Infiltrator
--    II…). Les fiches sont réunies (merge_games) et la fiche gardée est celle qui a l'élément propre
--    à la console ; quand l'autre fiche couvre aussi d'autres consoles, seules ses versions de cette
--    console changent de fiche. Les versions devenues doubles (même console, même zone, même
--    édition) n'en font plus qu'une : exemplaires, images, dates et éditeurs suivent, la date la
--    plus précise est gardée.
-- 4. Deux jeux différents au même titre (vérifiés) : retirés de la liste « Doublons possibles ».
-- 5. Titres : préfixe de tri de Wikipédia (data-sort-value="…"|) recopié dans 7 titres NES/FDS,
--    espaces en trop, et un titre japonais romanisé alors que le jeu est sorti en anglais.
--
-- Aucun exemplaire de membre n'était rattaché à ces versions le jour de l'audit ; s'il y en a
-- depuis, ils suivent leur version. Les fiches sont retrouvées par élément Wikidata, titre et
-- console (les numéros diffèrent d'une base à l'autre) : une fiche absente (tests) est ignorée.
-- Les cas douteux sont listés pour les modérateurs dans exports/audit-donnees-2026-12-01.md.
-- =====================================================================

-- Rang d'une précision de date (plus grand = plus précis)
create function pg_temp.precision_rank(p public.date_precision)
returns int language sql immutable as $$
  select case p when 'day' then 3 when 'month' then 2 when 'year' then 1 else 0 end
$$;

-- Fiche par élément Wikidata
create function pg_temp.game_of(p_qid text)
returns bigint language sql stable as $$
  select id from public.game where wikidata_id = p_qid
$$;

-- Les versions p_ids passent sur la fiche p_to. Chacune rejoint, s'il y en a une, la version de
-- p_to (hors p_ids) de même console, zone, édition et pays de boîte, aux codes compatibles ; la
-- version qui a une jaquette est gardée, la date la plus précise de chaque région aussi.
create function pg_temp.move_releases(p_ids bigint[], p_to bigint)
returns void
language plpgsql
as $$
declare
  d    public.release;
  k    bigint;
  v_keep bigint;
  v_dup  bigint;
begin
  if p_to is null or coalesce(cardinality(p_ids), 0) = 0 then
    return;
  end if;
  update public.release set game_id = p_to where id = any (p_ids) and game_id <> p_to;
  for d in select * from public.release where id = any (p_ids) order by id loop
    select r.id into k from public.release r
    where r.game_id = p_to and not (r.id = any (p_ids))
      and r.platform_id = d.platform_id and r.zone is not distinct from d.zone
      and r.edition_type = d.edition_type and r.edition_name is not distinct from d.edition_name
      and r.box_region_id is not distinct from d.box_region_id
      and (r.product_code is null or d.product_code is null or r.product_code = d.product_code)
    order by (r.product_code is null), r.id
    limit 1;
    if k is null then
      continue;
    end if;
    -- On garde celle qui a une jaquette (la première sinon)
    if not exists (select 1 from public.image i where i.release_id = k and i.type = 'front')
       and exists (select 1 from public.image i where i.release_id = d.id and i.type = 'front') then
      v_keep := d.id; v_dup := k;
    else
      v_keep := k; v_dup := d.id;
    end if;
    update public.release_region kr set release_date = dr.release_date, date_precision = dr.date_precision
    from public.release_region dr
    where kr.release_id = v_keep and dr.release_id = v_dup and dr.region_id = kr.region_id
      and dr.release_date is not null
      and pg_temp.precision_rank(dr.date_precision) > pg_temp.precision_rank(kr.date_precision);
    update public.release set product_code = coalesce(product_code, (select product_code from public.release where id = v_dup))
    where id = v_keep;
    perform private.merge_releases(v_keep, v_dup);
  end loop;
end;
$$;

-- Réunit la fiche p_dup dans p_keep (tout : versions, genres, studios, séries, résumé)
create function pg_temp.join_games(p_keep bigint, p_dup bigint)
returns void
language plpgsql
as $$
declare
  v_ids bigint[];
begin
  if p_keep is null or p_dup is null or p_keep = p_dup then
    raise notice 'Paire % / % absente : ignorée', p_keep, p_dup;
    return;
  end if;
  select coalesce(array_agg(id), '{}') into v_ids from public.release where game_id = p_dup;
  perform pg_temp.move_releases(v_ids, p_keep);
  perform public.merge_games(p_keep, p_dup, true);
end;
$$;

-- Les versions d'une console passent d'une fiche à une autre
create function pg_temp.move_platform(p_from bigint, p_to bigint, p_platform text, p_zone public.video_zone default null)
returns void
language plpgsql
as $$
declare
  v_ids bigint[];
begin
  if p_from is null or p_to is null or p_from = p_to then
    raise notice 'Déplacement % → % (%) impossible : ignoré', p_from, p_to, p_platform;
    return;
  end if;
  select coalesce(array_agg(r.id), '{}') into v_ids
  from public.release r join public.platform p on p.id = r.platform_id
  where r.game_id = p_from and p.short_name = p_platform and (p_zone is null or r.zone = p_zone);
  perform pg_temp.move_releases(v_ids, p_to);
end;
$$;

-- Première sortie d'une fiche : la plus ancienne date de ses versions
create function pg_temp.set_first_release(p_game bigint)
returns void
language sql
as $$
  update public.game g set first_release_date = x.release_date, first_release_precision = x.date_precision
  from (
    select rr.release_date, rr.date_precision
    from public.release r join public.release_region rr on rr.release_id = r.id
    where r.game_id = p_game and rr.release_date is not null
    order by rr.release_date, pg_temp.precision_rank(rr.date_precision) desc
    limit 1
  ) x
  where g.id = p_game;
$$;

-- Nouvelle fiche pour les versions d'une console, avec les genres et séries de la fiche d'origine
create function pg_temp.split_platform(p_from bigint, p_platform text, p_title text)
returns bigint
language plpgsql
as $$
declare
  v_new bigint;
begin
  if p_from is null or not exists (
    select 1 from public.release r join public.platform p on p.id = r.platform_id
    where r.game_id = p_from and p.short_name = p_platform
  ) then
    return null;
  end if;
  insert into public.game (title) values (p_title) returning id into v_new;
  insert into public.game_genre (game_id, genre_id) select v_new, genre_id from public.game_genre where game_id = p_from;
  insert into public.game_series (game_id, series_id) select v_new, series_id from public.game_series where game_id = p_from;
  update public.game set genres_reviewed = (select genres_reviewed from public.game where id = p_from) where id = v_new;
  perform pg_temp.move_platform(p_from, v_new, p_platform);
  perform pg_temp.set_first_release(v_new);
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. BurgerTime Deluxe
-- ---------------------------------------------------------------------
do $$
declare
  v_bt  bigint := pg_temp.game_of('Q1014915');
  v_btd bigint := pg_temp.game_of('Q122575363');
  v_ids bigint[];
begin
  if v_bt is null or v_btd is null then
    return;
  end if;
  select coalesce(array_agg(r.id), '{}') into v_ids
  from public.release r join public.platform p on p.id = r.platform_id
  where r.game_id = v_bt and p.short_name = 'GB' and r.local_title ilike 'burgertime deluxe';
  perform pg_temp.move_releases(v_ids, v_btd);
  update public.game set title = 'BurgerTime Deluxe' where id = v_btd and title = 'Burgertime Deluxe';
  update public.release set local_title = 'BurgerTime Deluxe' where game_id = v_btd and local_title = 'Burgertime Deluxe';
end $$;

-- ---------------------------------------------------------------------
-- 2. Monopoly : une fiche par adaptation
-- ---------------------------------------------------------------------
do $$
declare
  v_nes  bigint := pg_temp.game_of('Q28452235');
  v_sfc  bigint := pg_temp.game_of('Q11344455');
  v_snes bigint;
  v_jp   bigint;
begin
  if v_nes is null or (select title from public.game where id = v_nes) <> 'Monopoly' then
    return;
  end if;
  perform pg_temp.split_platform(v_nes, 'GB', 'Monopoly');
  perform pg_temp.split_platform(v_nes, 'GBC', 'Monopoly');
  perform pg_temp.split_platform(v_nes, 'MD', 'Monopoly');
  v_snes := pg_temp.split_platform(v_nes, 'SNES', 'Monopoly');

  if v_sfc is not null then
    -- La version américaine portée par la fiche du jeu japonais
    if v_snes is not null then
      perform pg_temp.move_platform(v_sfc, v_snes, 'SNES', 'NTSC-U');
      perform pg_temp.set_first_release(v_snes);
    end if;
    -- « Monopoly (Japanese game) » : la même sortie japonaise
    select g.id into v_jp from public.game g
    where g.title = 'Monopoly (Japanese game)' and g.wikidata_id is null
      and exists (select 1 from public.release r join public.platform p on p.id = r.platform_id
                  where r.game_id = g.id and p.short_name = 'SNES')
    order by g.id limit 1;
    if v_jp is not null then
      perform pg_temp.join_games(v_sfc, v_jp);
    end if;
    update public.release set local_title = 'モノポリー' where game_id = v_sfc and local_title = 'モノポリー (スーパーファミコン)';
    if not exists (select 1 from public.release where game_id = v_sfc and zone is distinct from 'NTSC-J') then
      perform pg_temp.set_first_release(v_sfc);
    end if;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 3. Même jeu, même console, deux fiches
-- ---------------------------------------------------------------------
-- Fiches entières (la première garde son élément Wikidata ; garde-fou sur le titre du double)
create function pg_temp.join_checked(p_keep_qid text, p_dup_qid text, p_dup_title text)
returns void
language plpgsql
as $$
declare
  v_keep bigint := pg_temp.game_of(p_keep_qid);
  v_dup  bigint;
begin
  select id into v_dup from public.game where wikidata_id = p_dup_qid and title = p_dup_title;
  perform pg_temp.join_games(v_keep, v_dup);
end;
$$;

--                          fiche gardée     fiche réunie     titre de la fiche réunie
select pg_temp.join_checked('Q94501',      'Q105265216',  'Grand Theft Auto');           -- GTA, Game Boy Color
select pg_temp.join_checked('Q56757283',   'Q113307242',  'NFL Blitz 2000');             -- Game Boy Color
select pg_temp.join_checked('Q111584698',  'Q1592239',    'Power Racer');                -- Q1592239 = Head On (arcade, 1979)
select pg_temp.join_checked('Q139376446',  'Q2648118',    'Cosmo Police Galivan');       -- NES ; Q2648118 = l'arcade
select pg_temp.join_checked('Q11673876',   'Q3389134',    'Higemaru Makaijima - Nanatsu no Shima Daibōken'); -- Q3389134 = Pirate Ship Higemaru
select pg_temp.join_checked('Q124360979',  'Q3303109',    'Majō Densetsu II: Daimashikyō Galious');         -- Q3303109 = version MSX
select pg_temp.join_checked('Q139603932',  'Q1665169',    'The Last Starfighter');       -- Q1665169 = Uridium
select pg_temp.join_checked('Q2511089',    'Q4900082',    'Orb-3D');                     -- Q4900082 = Beyond the Black Hole
select pg_temp.join_checked('Q114081408',  'Q7539945',    'Eek! The Cat');               -- Q7539945 = Sleepwalker
select pg_temp.join_checked('Q16267023',   'Q3518112',    'International Tennis Tour');  -- Q3518112 = Tennis Cup
select pg_temp.join_checked('Q5310170',    'Q86740937',   'Dual Orb');                   -- Dual Orb: Seireiju Densetsu
select pg_temp.join_checked('Q2795318',    'Q2579468',    'Crystal Mines');              -- Q2579468 = Crystal Mines II (Lynx)
select pg_temp.join_checked('Q14675880',   'Q15036953',   'Quattro Adventure');          -- Q15036953 = la série Quattro
select pg_temp.join_checked('Q139888876',  'Q343608',     'Action 52');
select pg_temp.join_checked('Q2138242',    'Q102315102',  'Infiltrator');                -- Q102315102 = Infiltrator II
select pg_temp.join_checked('Q21273066',   'Q23911',      'Wonderland Dizzy');           -- Q23911 = Magicland Dizzy
select pg_temp.join_checked('Q3532685',    'Q60738895',   'Total Recall');               -- Q60738895 = version Amiga / C64

-- Total Recall (NES) : « Sd.Kfz. 11 » (un semi-chenillé) n'est pas un studio
delete from public.game_developer gd using public.company c
where c.id = gd.company_id and c.name = 'Sd.Kfz. 11' and gd.game_id = pg_temp.game_of('Q3532685');

-- Fiches sans élément Wikidata, doubles d'une fiche de la même console
do $$
declare
  v_dup bigint;
begin
  select g.id into v_dup from public.game g
  where g.title = 'R.B.I. Baseball' and g.wikidata_id is null
    and not exists (select 1 from public.release r join public.platform p on p.id = r.platform_id where r.game_id = g.id and p.short_name <> 'NES');
  perform pg_temp.join_games(pg_temp.game_of('Q67198438'), v_dup);

  v_dup := null;
  select g.id into v_dup from public.game g
  where g.title = 'Star Force' and g.wikidata_id is null
    and not exists (select 1 from public.release r join public.platform p on p.id = r.platform_id where r.game_id = g.id and p.short_name <> 'NES');
  perform pg_temp.join_games(pg_temp.game_of('Q7600719'), v_dup);

  -- « Tetris » (Q71910, la série) : une fiche NES vide, sans zone ni date ni image
  v_dup := null;
  select g.id into v_dup from public.game g
  where g.wikidata_id = 'Q71910' and g.title = 'Tetris'
    and not exists (select 1 from public.release r join public.platform p on p.id = r.platform_id
                    where r.game_id = g.id and (p.short_name <> 'NES' or r.zone is not null))
    and not exists (select 1 from public.release r join public.image i on i.release_id = r.id where r.game_id = g.id);
  perform pg_temp.join_games(pg_temp.game_of('Q67387683'), v_dup);
end $$;

-- Fiches qui couvrent plusieurs consoles : leurs versions NES rejoignent la fiche NES
select pg_temp.move_platform(pg_temp.game_of('Q948387'),  pg_temp.game_of('Q134348453'), 'NES');  -- Captain America and The Avengers
select pg_temp.move_platform(pg_temp.game_of('Q5223679'), pg_temp.game_of('Q133880555'), 'NES');  -- Darkman
select pg_temp.move_platform(pg_temp.game_of('Q734758'),  pg_temp.game_of('Q3758947'),   'NES');  -- Gauntlet
select pg_temp.move_platform(pg_temp.game_of('Q3140325'), pg_temp.game_of('Q99519550'),  'NES');  -- Hook
select pg_temp.move_platform(pg_temp.game_of('Q2780270'), pg_temp.game_of('Q30900580'),  'NES');  -- Lethal Weapon
select pg_temp.move_platform(pg_temp.game_of('Q99522908'), pg_temp.game_of('Q108891607'), 'NES'); -- RoboCop 3
select pg_temp.move_platform(pg_temp.game_of('Q1989599'), pg_temp.game_of('Q116981097'), 'NES');  -- The Addams Family

-- ---------------------------------------------------------------------
-- 4. Jeux différents au même titre : retirés de « Doublons possibles »
-- ---------------------------------------------------------------------
-- Monopoly (une fiche par adaptation), Bomberman 64 (1997, 2001), Star Wars (Namco 1987, 1991),
-- The Black Bass (1986, 1988), Ninja Kid (Bandai) / Ninja-Kid (UPL), Spy Hunter (1983, 2001),
-- Super Mario Bros. 2 (américain / japonais), Terminator 2 (T2: The Arcade Game / Game Boy),
-- Tetris (Nintendo / Tengen)
insert into public.dismissed_duplicate (title_key, game_ids, dismissed_by)
select g.title_key, array_agg(g.id order by g.id), null
from public.game g
where g.title_key in (
  select public.normalize_name(t) from unnest(array['Monopoly', 'Bomberman 64', 'Star Wars', 'The Black Bass', 'Ninja Kid',
    'Spy Hunter', 'Super Mario Bros. 2', 'Terminator 2: Judgment Day', 'Tetris']) t
)
group by g.title_key
having count(*) > 1
on conflict (title_key) do update set game_ids = excluded.game_ids;

-- ---------------------------------------------------------------------
-- 5. Titres
-- ---------------------------------------------------------------------
-- Préfixe de tri de Wikipédia recopié dans le titre (l'adresse est recalculée, l'ancienne suit)
update public.game set title = regexp_replace(title, '^data-sort-value="[^"]*"\|\s*', '')
where title ~ '^data-sort-value="[^"]*"\|';
update public.release set local_title = regexp_replace(local_title, '^data-sort-value="[^"]*"\|\s*', '')
where local_title ~ '^data-sort-value="[^"]*"\|';

-- Espaces en trop (doubles, insécables, en début ou fin)
update public.game set title = btrim(regexp_replace(title, '[\s ]+', ' ', 'g'))
where title ~ '([\s ]{2,}| |^\s|\s$)';
update public.release set local_title = btrim(regexp_replace(local_title, '[\s ]+', ' ', 'g'))
where local_title ~ '([\s ]{2,}| |^\s|\s$)';

-- Titre japonais romanisé alors que le jeu est sorti en Amérique sous un titre anglais
update public.game g set title = 'Puss ''n Boots: Pero''s Great Adventure'
where g.title = 'Nagagutsu o Haita Neko: Sekai Isshū 80 Nichi Dai Bōken'
  and exists (select 1 from public.release r where r.game_id = g.id and r.zone = 'NTSC-U' and r.local_title = 'Puss ''n Boots: Pero''s Great Adventure');

-- Une version déplacée inscrit l'adresse de sa fiche d'origine dans l'historique de sa nouvelle
-- fiche : inutile (et trompeur) quand la fiche d'origine existe toujours avec cette adresse
delete from public.game_slug_history h where exists (select 1 from public.game g where g.slug = h.slug);

drop function pg_temp.join_checked(text, text, text);
drop function pg_temp.split_platform(bigint, text, text);
drop function pg_temp.set_first_release(bigint);
drop function pg_temp.move_platform(bigint, bigint, text, public.video_zone);
drop function pg_temp.join_games(bigint, bigint);
drop function pg_temp.move_releases(bigint[], bigint);
drop function pg_temp.game_of(text);
drop function pg_temp.precision_rank(public.date_precision);
