-- =====================================================================
-- Carte Mémoire · Exemplaires : ce que suivent les gros collectionneurs
-- =====================================================================
-- Un exemplaire possédé peut dire en plus :
-- - où il est rangé (« Meuble salon », « Carton 3 ») : on retrouve un jeu parmi des centaines ;
-- - à qui il est prêté ;
-- - ce que la boîte contient en plus de la boîte, la notice et le jeu (poster, carte
--   d'enregistrement, publicités, autocollants, carte du monde, bande-son, fourreau,
--   jaquette réversible…) ;
-- - où on en est dans le jeu : pas joué, en cours, terminé, fini à 100 %.
-- Un jeu recherché peut dire sa priorité (1 = haute, 3 = basse) et le prix au-delà duquel on
-- ne l'achète pas.
-- Tout reste privé : les exemplaires ne sont lisibles que par leur propriétaire, et la page
-- publique (public_collection) ne renvoie pas ces colonnes.
-- =====================================================================

create type public.play_status as enum ('unplayed', 'playing', 'finished', 'completed');

alter table public.collection_item
  add column storage_location text
    constraint collection_item_storage_location_length check (storage_location is null or char_length(btrim(storage_location)) between 1 and 60),
  add column loaned_to text
    constraint collection_item_loaned_to_length check (loaned_to is null or char_length(btrim(loaned_to)) between 1 and 60),
  add column extras text[]
    constraint collection_item_extras_known check (
      extras is null or extras <@ array['poster', 'registration_card', 'inserts', 'stickers', 'map', 'soundtrack', 'outer_box', 'reversible_cover', 'other']::text[]
    ),
  add column play_status public.play_status,
  add column wanted_priority smallint
    constraint collection_item_wanted_priority_range check (wanted_priority between 1 and 3),
  add column max_price numeric(10, 2)
    constraint collection_item_max_price_range check (max_price >= 0 and max_price <= 99999);

-- Les détails d'un exemplaire possédé ne vont pas sur un jeu recherché, et inversement
alter table public.collection_item drop constraint collection_item_owned_details;
alter table public.collection_item
  add constraint collection_item_owned_details check (
    status = 'owned'
    or (acquisition is null and purchase_place is null and has_spine_card is null and trade_status is null
        and storage_location is null and loaned_to is null and extras is null and play_status is null)
  ),
  add constraint collection_item_wanted_details check (
    status = 'wanted' or (wanted_priority is null and max_price is null)
  );

comment on column public.collection_item.storage_location is 'Où l''exemplaire est rangé (« Meuble salon », « Carton 3 »). Privé.';
comment on column public.collection_item.loaned_to is 'À qui l''exemplaire est prêté. Privé.';
comment on column public.collection_item.extras is 'Ce que la boîte contient en plus de la boîte, la notice et le jeu : poster, registration_card, inserts (publicités), stickers, map, soundtrack, outer_box (fourreau), reversible_cover, other.';
comment on column public.collection_item.play_status is 'Où on en est dans le jeu : unplayed, playing, finished, completed (100 %).';
comment on column public.collection_item.wanted_priority is 'Jeu recherché : priorité, de 1 (haute) à 3 (basse).';
comment on column public.collection_item.max_price is 'Jeu recherché : le prix au-delà duquel on ne l''achète pas. Privé.';
