-- =====================================================================
-- Dreamcast : le même jeu en deux fiches avec une autre console
--
-- Après l'import de la Dreamcast (20261128100800, 20261128100900), une vingtaine de jeux déjà
-- présents sur une autre console ont reçu une seconde fiche : sans élément Wikidata d'un côté
-- (romans visuels japonais portés sur PS1 ou PS2, Pop'n Music…), ou avec un élément propre à
-- la Dreamcast de l'autre. Chaque paire est réunie sur la fiche de l'autre console (merge_games :
-- versions, genres, studios, séries, résumé, élément Wikidata s'il lui manquait). Les titres
-- sont comparés sans accents, espaces ni ponctuation (« Pop 'n Music 3 Append Disc » = « Pop'n
-- Music 3 Append Disc ») ; sur une base qui n'a pas ces jeux (tests), la paire est ignorée.
-- Dave Mirra Freestyle BMX avait déjà deux fiches (PS1, Game Boy Color) : les trois n'en font
-- plus qu'une.
--
-- Gardés séparés, vérifiés : deux jeux différents au même titre, retirés de la liste
-- « Doublons possibles » de la modération — WWF Royal Rumble (1993, Super Nintendo et Mega
-- Drive ; 2000, Dreamcast), Xtreme Sports (Dreamcast, Innerloop ; Game Boy Color, WayForward),
-- Airforce Delta et Kao the Kangaroo (jeux à part sur Game Boy Color et Game Boy Advance),
-- Namco Museum (trois compilations différentes : Dreamcast 2000, PS2 et GameCube 2001, Game Boy
-- Advance). The Shinri Game (Game Boy 1995, Dreamcast 2001, du même éditeur) est laissé à la
-- décision d'un modérateur.
-- =====================================================================

-- La fiche de l'autre console (p_keep : une console où elle a des versions) reçoit les fiches
-- au même titre qui ont des versions Dreamcast (et, au besoin, celles d'autres consoles, p_also)
create function pg_temp.merge_with_dc(p_title text, p_keep text, p_also text[] default '{}')
returns void
language plpgsql
as $$
declare
  v_keep bigint;
  v_dup  bigint;
begin
  select g.id into v_keep from public.game g
  where public.normalize_name(g.title) = public.normalize_name(p_title)
    and exists (select 1 from public.release r join public.platform p on p.id = r.platform_id
                where r.game_id = g.id and p.short_name = p_keep)
  order by g.id
  limit 1;
  if v_keep is null then
    raise notice 'Fiche % (%) absente : ignorée', p_title, p_keep;
    return;
  end if;
  for v_dup in
    select g.id from public.game g
    where g.id <> v_keep and public.normalize_name(g.title) = public.normalize_name(p_title)
      and exists (select 1 from public.release r join public.platform p on p.id = r.platform_id
                  where r.game_id = g.id and (p.short_name = 'DC' or p.short_name = any (p_also)))
    order by g.id
  loop
    perform public.merge_games(v_keep, v_dup);
  end loop;
end;
$$;

--                              titre (d'une des fiches)                               console gardée
select pg_temp.merge_with_dc('Angel Wish: Kimi no Egao ni Chu!',                       'PS2');
select pg_temp.merge_with_dc('Baldr Force EXE',                                        'PS2');
select pg_temp.merge_with_dc('Dave Mirra Freestyle BMX',                               'PS1', '{GBC}');
select pg_temp.merge_with_dc('For Symphony: With All One''s Heart',                    'PS2');
select pg_temp.merge_with_dc('Kaitou Apricot',                                         'PS1');
select pg_temp.merge_with_dc('Maboroshi Tsukiyo',                                      'PS1');
select pg_temp.merge_with_dc('Mahjong Taikai II Special',                              'PS1');
select pg_temp.merge_with_dc('Nishikaze no Kyoushikyouku: The Rhapsody of Zephyr',     'PS2');
select pg_temp.merge_with_dc('Pia Carrot e Youkoso!! 3',                               'PS2');
select pg_temp.merge_with_dc('Pop''n Music',                                           'PS1');
select pg_temp.merge_with_dc('Pop''n Music 2',                                         'PS1');
select pg_temp.merge_with_dc('Pop''n Music 3 Append Disc',                             'PS1');
select pg_temp.merge_with_dc('Pop''n Music 4 Append Disc',                             'PS1');
select pg_temp.merge_with_dc('Shanghai: Dynasty',                                      'PS1');
select pg_temp.merge_with_dc('Shinseiki Evangelion: Typing E-Keikaku',                 'PS2');
select pg_temp.merge_with_dc('Suigetsu Mayoi-Gokoro',                                  'PS2');
select pg_temp.merge_with_dc('Sweet Season',                                           'PS2');
select pg_temp.merge_with_dc('Taxi 2',                                                 'PS1');
select pg_temp.merge_with_dc('Tentama: 1st Sunnyside',                                 'PS2');
select pg_temp.merge_with_dc('Utau * Tumbling Dice',                                   'PS2');
select pg_temp.merge_with_dc('Winning Post 4: Program 2000',                           'PS1');

drop function pg_temp.merge_with_dc(text, text, text[]);

-- Deux jeux distincts (ou plus) au même titre : retirés de la liste « Doublons possibles »
insert into public.dismissed_duplicate (title_key, game_ids, dismissed_by)
select g.title_key, array_agg(g.id order by g.id), null
from public.game g
where public.normalize_name(g.title) in (
  select public.normalize_name(t) from unnest(array['WWF Royal Rumble', 'Xtreme Sports', 'Airforce Delta', 'Kao the Kangaroo', 'Namco Museum']) t
)
group by g.title_key
having count(*) > 1
   and bool_or(exists (select 1 from public.release r join public.platform p on p.id = r.platform_id where r.game_id = g.id and p.short_name = 'DC'))
on conflict (title_key) do update set game_ids = excluded.game_ids;
