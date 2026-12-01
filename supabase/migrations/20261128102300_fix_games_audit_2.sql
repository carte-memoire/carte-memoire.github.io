-- =====================================================================
-- Carte Mémoire · Audit des données des jeux, suite (1er décembre 2026)
--
-- 1. Fiches de cartouches NES pirates (Taïwan, Chine) qui portaient l'élément Wikidata, le
--    résumé et les versions du jeu officiel dont elles sont une copie : « Feng Yin Dao » portait
--    Link's Awakening (Game Boy), « Donkey Kong Country 4 » le vrai Donkey Kong Country… Chaque
--    fiche reprend le titre du jeu officiel (et une adresse calculée à nouveau), la cartouche
--    pirate part sur sa propre fiche, qui garde l'ancienne adresse.
-- 2. Versions sur la mauvaise fiche : « Rockman: Battle & Chase » (PS1) sous « Rockman », la
--    version FDS de Doki Doki Panic sous Super Mario Bros. 2, le SpyHunter PS2 de 2001 sous le
--    Spy Hunter de 1983 ; Formation Soccer 2002 (GBA, Spike) sous Super Soccer (SNES, 1991).
--    Titres : « Rockman » → « Mega Man » (la fiche porte la NES), « T2: The Arcade Game » (titre
--    de toutes ses versions), titre japonais de The Minish Cap.
-- 3. Sociétés en double sans élément Wikidata réunies avec leur fiche (SCEI et « Sony Computer
--    Entertainment » → Sony Interactive Entertainment, SCEA, SCEE, Banpresto, 3DO, Midway,
--    Rare, Epoch) ; « バンプレスト » → « Banpresto », « Rare Ltd. » → « Rare », « Epoch Co. » →
--    « Epoch ». merge_companies accepte maintenant d'être lancée par une migration et garde les
--    anciens noms (company_former_name) de la fiche réunie. Restent aux modérateurs les paires à
--    deux éléments Wikidata (Psygnosis / SCE Studio Liverpool, les deux Eidos Interactive).
-- 4. Bouts de nom de société (« Ltd. », « Inc ») nés d'un découpage à la virgule : retirés des
--    versions et des jeux qui ont aussi la vraie société ; la fiche disparaît si plus rien ne
--    la cite.
-- 5. Le nom d'époque vaut aussi pour les développeurs (public.studio_era_name(game_developer),
--    à la date de la première sortie du jeu) ; anciens noms ajoutés : Ubi Soft (jusqu'en
--    septembre 2003), Sony Computer Entertainment Europe (jusqu'en avril 2016).
--
-- Fiches retrouvées par élément Wikidata, titre et console : absentes (tests), rien n'est fait.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Outils (les mêmes que 20261128102100)
-- ---------------------------------------------------------------------
create function pg_temp.precision_rank(p public.date_precision)
returns int language sql immutable as $$
  select case p when 'day' then 3 when 'month' then 2 when 'year' then 1 else 0 end
$$;

create function pg_temp.game_of(p_qid text)
returns bigint language sql stable as $$
  select id from public.game where wikidata_id = p_qid
$$;

-- Un lien « réédition de » ne tient que dans une même fiche : ceux qui iraient d'une fiche à
-- l'autre sont défaits avant le déplacement (« Rockman: Battle & Chase », marqué réédition de
-- « Rockman »), comme le fait public.move_release
create function pg_temp.detach_reissues(p_ids bigint[])
returns void
language sql
as $$
  update public.release set reissue_of = null
  where id = any (p_ids) and reissue_of is not null and not (reissue_of = any (p_ids));
  update public.release set reissue_of = null
  where reissue_of = any (p_ids) and not (id = any (p_ids));
$$;

-- Réédition arrivée sans version d'origine : rattachée à la seule version normale de même
-- console et même zone de sa nouvelle fiche, s'il n'y en a qu'une
create function pg_temp.relink_reissues(p_ids bigint[])
returns void
language sql
as $$
  update public.release d set reissue_of = (
    select s.id from public.release s
    where s.game_id = d.game_id and s.id <> d.id and s.platform_id = d.platform_id
      and s.zone is not distinct from d.zone and s.edition_type = 'standard')
  where d.id = any (p_ids) and d.edition_type = 'reissue' and d.reissue_of is null
    and (select count(*) from public.release s
         where s.game_id = d.game_id and s.id <> d.id and s.platform_id = d.platform_id
           and s.zone is not distinct from d.zone and s.edition_type = 'standard') = 1;
$$;

create function pg_temp.move_releases(p_ids bigint[], p_to bigint)
returns void
language plpgsql
as $$
declare
  d      public.release;
  k      bigint;
  v_keep bigint;
  v_dup  bigint;
begin
  if p_to is null or coalesce(cardinality(p_ids), 0) = 0 then
    return;
  end if;
  perform pg_temp.detach_reissues(p_ids);
  update public.release set game_id = p_to where id = any (p_ids) and game_id <> p_to;
  perform pg_temp.relink_reissues(p_ids);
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

-- Adresse recalculée d'après la console et le titre actuels (l'ancienne reste dans l'historique)
create function pg_temp.reslug(p_game bigint)
returns void
language plpgsql
as $$
declare
  v_old text := (select slug from public.game where id = p_game);
begin
  update public.game set slug = null where id = p_game;
  perform private.assign_game_slug(p_game);
  if v_old is not null and v_old is distinct from (select slug from public.game where id = p_game) then
    insert into public.game_slug_history (slug, game_id) values (v_old, p_game) on conflict (slug) do nothing;
  end if;
end;
$$;

-- Les versions d'une fiche (par console et titre local) partent sur une nouvelle fiche
create function pg_temp.split_off(p_from bigint, p_platform text, p_local_title text, p_title text, p_copy_genres boolean)
returns bigint
language plpgsql
as $$
declare
  v_ids bigint[];
  v_new bigint;
begin
  select coalesce(array_agg(r.id), '{}') into v_ids
  from public.release r join public.platform p on p.id = r.platform_id
  where r.game_id = p_from and p.short_name = p_platform and r.local_title = p_local_title;
  if p_from is null or cardinality(v_ids) = 0
     or not exists (select 1 from public.release r where r.game_id = p_from and not (r.id = any (v_ids))) then
    return null;
  end if;
  insert into public.game (title) values (p_title) returning id into v_new;
  if p_copy_genres then
    insert into public.game_genre (game_id, genre_id) select v_new, genre_id from public.game_genre where game_id = p_from;
  end if;
  perform pg_temp.detach_reissues(v_ids);
  update public.release set game_id = v_new where id = any (v_ids);
  perform pg_temp.set_first_release(v_new);
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. Cartouches pirates : la fiche redevient celle du jeu officiel
-- ---------------------------------------------------------------------
create function pg_temp.free_official(p_qid text, p_pirate_title text, p_official_title text)
returns void
language plpgsql
as $$
declare
  v_game  bigint;
  v_pirate bigint;
begin
  select id into v_game from public.game where wikidata_id = p_qid and title = p_pirate_title;
  v_pirate := pg_temp.split_off(v_game, 'NES', p_pirate_title, p_pirate_title, false);
  if v_pirate is null then
    raise notice 'Fiche % (%) absente ou déjà corrigée : ignorée', p_pirate_title, p_qid;
    return;
  end if;
  -- Le jeu officiel : sa vraie première sortie, son titre, une adresse de sa console
  perform pg_temp.set_first_release(v_game);
  update public.game set title = p_official_title, slug = null where id = v_game;
  if (select slug from public.game where id = v_game) is null then
    perform private.assign_game_slug(v_game);
  end if;
  -- La cartouche pirate reprend l'ancienne adresse (nes/feng-yin-dao…)
  update public.game set slug = null where id = v_pirate;
  perform private.assign_game_slug(v_pirate);
end;
$$;

--                          élément Wikidata  titre de la cartouche pirate          titre du jeu officiel
select pg_temp.free_official('Q1060323', 'Feng Yin Dao',                 'The Legend of Zelda: Link''s Awakening');
select pg_temp.free_official('Q474798',  'Shen Qi De Mao Zi',            'The Legend of Zelda: The Minish Cap');
select pg_temp.free_official('Q370055',  'Zelda: Triforce of the Gods',  'The Legend of Zelda: A Link to the Past');
select pg_temp.free_official('Q1074369', 'Garou Densetsu Special',       'Fatal Fury Special');
select pg_temp.free_official('Q1368099', 'Contra Spirits',               'Contra III: The Alien Wars');
select pg_temp.free_official('Q518987',  'Donkey Kong Country 4',        'Donkey Kong Country');
select pg_temp.free_official('Q3141541', 'Bomber Boy',                   'Mega Bomberman');

update public.release set local_title = 'ゼルダの伝説 ふしぎのぼうし'
where local_title = 'Zeruda no Densetsu Fushigi no Bōshi' and game_id = pg_temp.game_of('Q474798');

-- ---------------------------------------------------------------------
-- 2. Versions sur la mauvaise fiche, titres
-- ---------------------------------------------------------------------
do $$
declare
  v_ids bigint[];
  v_spy bigint := pg_temp.game_of('Q1788165');      -- Spy Hunter (1983)
  v_spy2001 bigint := pg_temp.game_of('Q775291');   -- SpyHunter (2001)
  v_soccer bigint;
begin
  -- Rockman: Battle & Chase → Mega Man Battle & Chase
  select coalesce(array_agg(r.id), '{}') into v_ids
  from public.release r join public.platform p on p.id = r.platform_id
  where r.game_id = pg_temp.game_of('Q6586317') and p.short_name = 'PS1' and r.local_title = 'Rockman: Battle & Chase';
  perform pg_temp.move_releases(v_ids, pg_temp.game_of('Q4348549'));
  update public.game g set title = 'Mega Man'
  where g.wikidata_id = 'Q6586317' and g.title = 'Rockman'
    and exists (select 1 from public.release r where r.game_id = g.id and r.local_title = 'Mega Man');

  -- Doki Doki Panic (FDS) → sa fiche
  select coalesce(array_agg(r.id), '{}') into v_ids
  from public.release r join public.platform p on p.id = r.platform_id
  where r.game_id = pg_temp.game_of('Q854479') and p.short_name = 'FDS' and r.local_title = 'Yume Kōjō: Doki Doki Panic';
  perform pg_temp.move_releases(v_ids, pg_temp.game_of('Q2705630'));

  -- SpyHunter PS2 (2001, Paradigm) → la fiche de 2001 ; le jeu de 1983 perd Paradigm et son adresse ps2/
  if v_spy is not null and v_spy2001 is not null then
    select coalesce(array_agg(r.id), '{}') into v_ids
    from public.release r join public.platform p on p.id = r.platform_id
    where r.game_id = v_spy and p.short_name = 'PS2';
    if cardinality(v_ids) > 0 then
      perform pg_temp.move_releases(v_ids, v_spy2001);
      delete from public.game_developer gd using public.company c
      where c.id = gd.company_id and gd.game_id = v_spy and c.name = 'Paradigm Entertainment';
      perform pg_temp.reslug(v_spy);
      -- L'ancienne adresse (ps2/spy-hunter) mène au jeu PS2
      update public.game_slug_history h set game_id = v_spy2001
      where h.slug like 'ps2/%' and h.game_id = v_spy;
    end if;
  end if;

  -- Formation Soccer 2002 (GBA, Spike) : un autre jeu que Super Soccer (SNES, 1991)
  v_soccer := pg_temp.split_off(pg_temp.game_of('Q1724425'), 'GBA', 'Formation Soccer 2002', 'Formation Soccer 2002', true);

  -- T2: The Arcade Game : le titre de toutes les versions de la fiche
  update public.game g set title = 'T2: The Arcade Game'
  where g.wikidata_id = 'Q3511972' and g.title = 'Terminator 2: Judgment Day'
    and not exists (select 1 from public.release r where r.game_id = g.id and r.local_title <> 'T2: The Arcade Game');
end $$;

-- ---------------------------------------------------------------------
-- 3. Sociétés en double
-- ---------------------------------------------------------------------
-- merge_companies : utilisable par une migration (sans membre connecté), anciens noms gardés
create or replace function public.merge_companies(keep_id bigint, duplicate_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.company;
  d public.company;
begin
  -- Sans utilisateur connecté, c'est une migration ou un script serveur
  if (select auth.uid()) is not null
     and not ((select private.is_moderator()) and (select private.is_aal2())) then
    raise exception 'Seuls les modérateurs, en double authentification, peuvent fusionner des studios';
  end if;
  if keep_id = duplicate_id then
    raise exception 'Choisis deux studios différents';
  end if;
  select * into k from public.company where id = keep_id for update;
  select * into d from public.company where id = duplicate_id for update;
  if k.id is null or d.id is null then
    raise exception 'Studio introuvable';
  end if;

  insert into public.game_developer (game_id, company_id)
  select gd.game_id, keep_id from public.game_developer gd where gd.company_id = duplicate_id
  on conflict do nothing;
  delete from public.game_developer where company_id = duplicate_id;

  insert into public.release_company (release_id, company_id, role)
  select rc.release_id, keep_id, rc.role from public.release_company rc where rc.company_id = duplicate_id
  on conflict do nothing;
  delete from public.release_company where company_id = duplicate_id;

  update public.platform set manufacturer_id = keep_id where manufacturer_id = duplicate_id;

  -- Anciens noms de la fiche réunie (s'ils ne font pas double emploi)
  update public.company_former_name f set company_id = keep_id
  where f.company_id = duplicate_id
    and not exists (select 1 from public.company_former_name o
                    where o.company_id = keep_id and o.valid_from is not distinct from f.valid_from
                      and o.valid_until is not distinct from f.valid_until);

  if k.wikidata_id is null and d.wikidata_id is not null then
    update public.company set wikidata_id = null where id = duplicate_id;
    update public.company set wikidata_id = d.wikidata_id where id = keep_id;
  end if;
  update public.company set country = coalesce(country, d.country), updated_at = now() where id = keep_id;

  update public.company_alias set company_id = keep_id where company_id = duplicate_id;
  if d.name_key is distinct from k.name_key and d.name_key is not null then
    insert into public.company_alias (name_key, company_id) values (d.name_key, keep_id)
    on conflict (name_key) do update set company_id = excluded.company_id;
  end if;
  delete from public.dismissed_company_duplicate where duplicate_id in (company_a, company_b);
  delete from public.company where id = duplicate_id;
end;
$$;
revoke execute on function public.merge_companies(bigint, bigint) from public, anon;
grant execute on function public.merge_companies(bigint, bigint) to authenticated;

-- Une fiche sans élément Wikidata (p_name) réunie avec celle de l'élément p_keep_qid
create function pg_temp.merge_company_into(p_keep_qid text, p_name text)
returns void
language plpgsql
as $$
declare
  v_keep bigint := (select id from public.company where wikidata_id = p_keep_qid);
  v_dup  bigint;
begin
  if v_keep is null then
    return;
  end if;
  for v_dup in select id from public.company where name = p_name and wikidata_id is null and id <> v_keep loop
    perform public.merge_companies(v_keep, v_dup);
  end loop;
end;
$$;

--                              fiche gardée   fiche réunie (sans élément Wikidata)
select pg_temp.merge_company_into('Q18594',    'Sony Computer Entertainment');
select pg_temp.merge_company_into('Q18594',    'SCEI');
select pg_temp.merge_company_into('Q54150925', 'SCEA');                 -- Sony Computer Entertainment America
select pg_temp.merge_company_into('Q60603602', 'SCEE');                 -- Sony Interactive Entertainment Europe
select pg_temp.merge_company_into('Q1371744',  'Banpresto');
select pg_temp.merge_company_into('Q1062171',  '3DO');                  -- The 3DO Company
select pg_temp.merge_company_into('Q149947',   'Midway');               -- Midway Games
select pg_temp.merge_company_into('Q642707',   'Rare');
select pg_temp.merge_company_into('Q132358',   'Epoch');
select pg_temp.merge_company_into('Q132358',   'Epoch Co.|Epoch');

update public.company set name = 'Banpresto' where wikidata_id = 'Q1371744' and name = 'バンプレスト';
update public.company set name = 'Rare'      where wikidata_id = 'Q642707'  and name = 'Rare Ltd.';
update public.company set name = 'Epoch'     where wikidata_id = 'Q132358'  and name = 'Epoch Co.';

-- ---------------------------------------------------------------------
-- 4. Bouts de nom (« Ltd. », « Inc ») à côté de la vraie société
-- ---------------------------------------------------------------------
delete from public.release_company rc using public.company c
where c.id = rc.company_id and c.name ~* '^(ltd\.?|inc\.?|co\.?|llc|corp\.?)$'
  and exists (select 1 from public.release_company o where o.release_id = rc.release_id and o.company_id <> rc.company_id and o.role = rc.role);
delete from public.game_developer gd using public.company c
where c.id = gd.company_id and c.name ~* '^(ltd\.?|inc\.?|co\.?|llc|corp\.?)$'
  and exists (select 1 from public.game_developer o where o.game_id = gd.game_id and o.company_id <> gd.company_id);
delete from public.company c
where c.name ~* '^(ltd\.?|inc\.?|co\.?|llc|corp\.?)$' and c.wikidata_id is null
  and not exists (select 1 from public.release_company rc where rc.company_id = c.id)
  and not exists (select 1 from public.game_developer gd where gd.company_id = c.id)
  and not exists (select 1 from public.platform p where p.manufacturer_id = c.id)
  and not exists (select 1 from public.dismissed_company_duplicate x where c.id in (x.company_a, x.company_b));

-- ---------------------------------------------------------------------
-- 5. Nom d'époque des développeurs, nouveaux anciens noms
-- ---------------------------------------------------------------------
-- Nom du studio à la première sortie du jeu (champ calculé : game_developer(studio_era_name, …))
create function public.studio_era_name(gd public.game_developer)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select f.name
     from public.company_former_name f, public.game g
     where g.id = gd.game_id and f.company_id = gd.company_id and g.first_release_date is not null
       and (f.valid_from is null or g.first_release_date >= f.valid_from)
       and (f.valid_until is null or g.first_release_date < f.valid_until)
     order by f.valid_until nulls last
     limit 1),
    (select c.name from public.company c where c.id = gd.company_id)
  );
$$;
revoke execute on function public.studio_era_name(public.game_developer) from public;
grant execute on function public.studio_era_name(public.game_developer) to anon, authenticated;

insert into public.company_former_name (company_id, name, valid_from, valid_until, source)
select c.id, v.name, v.valid_from::date, v.valid_until::date, v.source
from (values
  ('Q188273',  'Ubi Soft',                          null, '2003-09-01', 'Wikidata Q188273 : Ubi Soft Entertainment (1986-2003)'),
  ('Q60603602', 'Sony Computer Entertainment Europe', null, '2016-04-01', 'Wikidata Q60603602, nom officiel (1996-2016)')
) as v(qid, name, valid_from, valid_until, source)
join public.company c on c.wikidata_id = v.qid
where not exists (select 1 from public.company_former_name f where f.company_id = c.id and f.name = v.name);

-- Une version déplacée inscrit l'adresse de sa fiche d'origine dans l'historique de sa nouvelle
-- fiche : inutile quand la fiche d'origine existe toujours avec cette adresse
delete from public.game_slug_history h where exists (select 1 from public.game g where g.slug = h.slug);

drop function pg_temp.merge_company_into(text, text);
drop function pg_temp.free_official(text, text, text);
drop function pg_temp.split_off(bigint, text, text, text, boolean);
drop function pg_temp.reslug(bigint);
drop function pg_temp.set_first_release(bigint);
drop function pg_temp.move_releases(bigint[], bigint);
drop function pg_temp.relink_reissues(bigint[]);
drop function pg_temp.detach_reissues(bigint[]);
drop function pg_temp.game_of(text);
drop function pg_temp.precision_rank(public.date_precision);
