-- ---------------------------------------------------------------------
-- Collection publique d'un membre : la vraie tranche et le verso de chaque version
-- (spine_path, back_path), s'ils sont dans la base. Son étagère montre alors la tranche
-- scannée (images importées de ScreenScraper) au lieu de la tranche dessinée, et le boîtier
-- sorti de l'étagère son vrai verso, comme sur « Ma collection ». Pas d'emprunt à une autre
-- version (contrairement au recto) : une tranche d'une autre région serait fausse.
-- Le reste de la fonction est inchangé (20261125120000_shelf_order.sql). Toujours rien de
-- privé (prix, lieux, dates, notes).
-- ---------------------------------------------------------------------
drop function public.public_collection(text);
create function public.public_collection(member text)
returns table (
  status public.item_status, release_id bigint, game_id bigint, game_title text, local_title text,
  zone public.video_zone, edition_type public.edition_type, edition_name text, languages text[], platform text,
  cover_path text, release_date date, condition public.item_condition,
  has_box boolean, has_manual boolean, has_media boolean, has_spine_card boolean, trade_status public.trade_status,
  game_slug text, item_id bigint, product_code text, shelf_position integer,
  spine_path text, back_path text
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.status, r.id, g.id, g.title, r.local_title, r.zone, r.edition_type, r.edition_name, r.languages, pl.short_name,
         coalesce(
           (select i.path from public.image i where i.release_id = r.id and i.type = 'front' order by i.id limit 1),
           (select i.path from public.image i join public.release r2 on r2.id = i.release_id
            where r2.game_id = g.id and r2.platform_id = r.platform_id and i.type = 'front'
            order by (r2.zone = r.zone) desc nulls last, (r2.edition_type = 'standard') desc, r2.id, i.id limit 1)
         ),
         coalesce((select min(rr.release_date) from public.release_region rr where rr.release_id = r.id), g.first_release_date),
         c.condition, c.has_box, c.has_manual, c.has_media, c.has_spine_card, c.trade_status, g.slug,
         c.id, r.product_code, c.shelf_position,
         (select i.path from public.image i where i.release_id = r.id and i.type = 'spine' order by i.id limit 1),
         (select i.path from public.image i where i.release_id = r.id and i.type = 'back' order by i.id limit 1)
  from public.profile p
  join public.collection_item c on c.profile_id = p.id
  join public.release r on r.id = c.release_id
  join public.game g on g.id = r.game_id
  join public.platform pl on pl.id = r.platform_id
  where lower(p.username) = lower(member)
    and (p.public_collection or p.id = (select auth.uid()))
  order by g.title_key, r.zone, r.id, c.id;
$$;
revoke execute on function public.public_collection(text) from public;
grant execute on function public.public_collection(text) to anon, authenticated;
