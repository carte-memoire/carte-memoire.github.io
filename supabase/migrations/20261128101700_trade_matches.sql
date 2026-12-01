-- =====================================================================
-- Carte Mémoire · Recherchés ↔ à échanger : les membres se trouvent
-- =====================================================================
-- Un membre cherche un jeu ; un autre l'a en double, proposé à l'échange ou à la vente.
-- Le site les rapproche :
-- - trade_matches() : pour le membre connecté, les exemplaires proposés par d'autres
--   membres qui correspondent à ses jeux recherchés (même jeu, même console ; la même
--   version d'abord) ;
-- - trade_offers(jeu) : sur la fiche d'un jeu, qui propose quelle version.
-- Seulement les collections publiques : un membre dont la collection est privée n'apparaît
-- jamais. Ni prix, ni notes, ni lieu d'achat : l'état et le contenu de la boîte, comme sur la
-- page publique du membre.
--
-- Pour se contacter, le site n'a pas de messagerie : chaque membre peut écrire sur son profil
-- comment le joindre pour un échange (pseudo Discord, forum…). C'est public, facultatif,
-- 120 caractères au plus, affiché sur sa page publique.
-- =====================================================================

alter table public.profile add column trade_contact text
  constraint profile_trade_contact_length check (trade_contact is null or char_length(trade_contact) between 1 and 120);
comment on column public.profile.trade_contact is
  'Comment joindre le membre pour un échange (pseudo Discord, forum…). Public, facultatif ; affiché sur sa page publique.';
grant update (trade_contact) on public.profile to authenticated;

-- Sur la fiche d'un jeu : les exemplaires proposés, version par version (collections
-- publiques ; le membre connecté voit aussi les siens)
create function public.trade_offers(p_game bigint)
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
  where r.game_id = p_game
    and c.status = 'owned' and c.trade_status is not null
    and (p.public_collection or p.id = (select auth.uid()))
  order by r.id, lower(p.username), c.id;
$$;
revoke execute on function public.trade_offers(bigint) from public;
grant execute on function public.trade_offers(bigint) to anon, authenticated;

-- Pour le membre connecté : ce que les autres proposent parmi ses jeux recherchés
create function public.trade_matches()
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
    select c.release_id, r.game_id, r.platform_id
    from public.collection_item c
    join public.release r on r.id = c.release_id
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
    and exists (select 1 from wanted w where w.game_id = r.game_id and w.platform_id = r.platform_id)
  order by exists (select 1 from wanted w where w.release_id = r.id) desc, g.title_key, r.id, lower(p.username), c.id;
$$;
revoke execute on function public.trade_matches() from public;
grant execute on function public.trade_matches() to authenticated;
