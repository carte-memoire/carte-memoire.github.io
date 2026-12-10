-- =====================================================================
-- Carte Mémoire · Thème au libellé anglais venu de l'import Saturn
--
-- L'import Wikidata de la Saturn (20261128102700) a créé le thème « Hanafuda video game »
-- (Q133892083, faute de libellé français) : il prend le nom court, comme les autres thèmes
-- « … video game » (20261102120800_themes_cleanup). S'il existe déjà un thème « Hanafuda »,
-- celui-ci reçoit ses jeux et l'élément Wikidata y renvoie (genre_alias).
-- =====================================================================

do $$
declare
  v_old public.genre;
  v_new public.genre;
begin
  select * into v_old from public.genre where name = 'Hanafuda video game';
  if not found then
    return; -- déjà fait, ou base de test sans ce thème
  end if;
  select * into v_new from public.genre where name = 'Hanafuda' and id <> v_old.id;
  if found then
    insert into public.game_genre (game_id, genre_id)
    select gg.game_id, v_new.id from public.game_genre gg where gg.genre_id = v_old.id
    on conflict do nothing;
    delete from public.game_genre where genre_id = v_old.id;
    if v_old.wikidata_id is not null then
      insert into public.genre_alias (wikidata_id, genre_id) values (v_old.wikidata_id, v_new.id)
      on conflict (wikidata_id) do update set genre_id = excluded.genre_id;
    end if;
    delete from public.genre where id = v_old.id;
  else
    update public.genre set name = 'Hanafuda' where id = v_old.id;
  end if;
end;
$$;
