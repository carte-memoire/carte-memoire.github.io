-- ---------------------------------------------------------------------
-- Format du boîtier d'une version (docs/boitiers-speciaux-ps1-pal.md, « Proposition de modèle »).
--
-- Règle du site (décision de l'utilisateur, 2026-12-08) : sans valeur (null), le boîtier est
-- celui de la console et de la zone ; pour la PS1, une version de 3 disques ou plus est rangée
-- dans le boîtier double (« fatbox »), une version de 2 disques dans le boîtier normal avec un
-- plateau basculant au milieu. La colonne ne note que les exceptions :
--   'normal' : boîtier normal malgré 3 disques ou plus ;
--   'double' : boîtier double, même avec 1 ou 2 disques (premiers jeux PAL de 1995-1996…).
-- D'autres formats (petit boîtier noir, boîte en carton de 1995, coffret) viendront avec leur
-- boîtier 3D.
--
-- Données : les jeux PAL vendus en boîtier double d'après le dossier des collectionneurs de
-- Gamopat (§1.4), sans ceux qui existent aussi en boîtier normal (« * » : deux tirages sous le
-- même code, à distinguer plus tard par une version de plus), sans les éditions
-- australiennes, les compilations ni les collectors. Toutes les versions PAL standard du jeu
-- (une par pays ou par langue), pas les rééditions (Platinum : boîtier normal). Chaque ligne
-- vérifie la version (zone, édition, code produit) : une version modifiée depuis est laissée.
-- ---------------------------------------------------------------------
create type public.case_format as enum ('normal', 'double');

alter table public.release add column case_format public.case_format;
comment on column public.release.case_format is
  'Boîtier de la version quand ce n''est pas celui de la console et de la zone (null : le boîtier habituel ; PS1 : boîtier double dès 3 disques).';

with liste(release_id, product_code) as (values
  -- Assault Rigs, Atlantis: The Lost Tales, Blast Chamber, Break Point
  (2467, 'SLES-00093'), (2128, 'SLES-01291'), (182, 'SLES-00476'), (2660, 'SLES-00258'),
  -- Capcom Generations (deux boîtes PAL)
  (6975, 'SLES-02098'), (7348, 'SLES-01881'),
  -- Chronicles of the Sword
  (1729, 'SLES-00165'), (6697, 'SLES-00191'), (6698, 'SLES-00192'), (6699, 'SLES-00167'), (6700, 'SLES-00166'),
  -- D
  (2954, 'SLES-00065'), (6443, 'SLES-00160'), (6444, 'SLES-00161'),
  -- Defcon 5
  (3016, 'SLES-00081'), (6888, 'SLES-00147'), (6889, 'SLES-00146'), (6890, 'SLES-00148'), (6891, 'SLES-00149'),
  -- Disruptor
  (3103, 'SLES-00535'), (6716, 'SLES-00565'), (6717, 'SLES-00564'),
  -- Fear Effect, Fear Effect 2: Retro Helix
  (426, 'SLES-02166'), (6493, 'SLES-02168'), (6494, 'SLES-02167'), (3297, 'SLES-03386'),
  -- Final Fantasy VII
  (1596, 'SCES-00867'), (6309, 'SCES-00900'), (6310, 'SCES-00869'), (6311, 'SCES-00868'),
  -- Final Fantasy VIII
  (3340, 'SLES-02080'), (6380, 'SLES-02084'), (6381, 'SLES-02083'), (6382, 'SLES-02082'), (6383, 'SLES-02081'),
  -- Final Fantasy IX
  (3343, 'SLES-02965'), (6394, 'SLES-02969'), (6395, 'SLES-02968'), (6396, 'SLES-02967'), (6397, 'SLES-02966'),
  -- Galerians
  (3443, 'SLES-02328'), (6355, 'SLES-02330'), (6356, 'SLES-02329'),
  -- (TNN Motor Sports) Hardcore 4x4
  (5825, null),
  -- Koudelka
  (4029, 'SLES-02897'), (6571, 'SLES-02901'), (6572, 'SLES-02900'), (6573, 'SLES-02899'), (6574, 'SLES-02898'),
  -- Krazy Ivan
  (4036, 'SLES-00084'), (6742, 'SLES-00126'), (6743, 'SLES-00125'), (6744, 'SLES-00127'), (6745, 'SLES-00128'),
  -- The Legend of Dragoon
  (4078, 'SCES-03043'), (6686, 'SCES-03047'), (6687, 'SCES-03046'), (6688, 'SCES-03045'), (6689, 'SCES-03044'),
  -- (The Adventures of) Lomax
  (2348, 'SLES-00451'),
  -- Metal Gear Solid, Metal Gear Solid: Special Missions
  (4297, 'SLES-01370'), (6904, 'SLES-01734'), (6905, 'SLES-01508'), (6906, 'SLES-01507'), (6907, 'SLES-01506'), (4301, null),
  -- Motor Toon Grand Prix 2, Novastorm, Power Move Pro Wrestling, Power Serve (3D Tennis), Psychic Detective
  (4417, 'SCES-00245'), (4606, 'SCES-00011'), (4887, 'SLES-00202'), (4894, 'SLES-00118'), (2276, 'SLES-00070'),
  -- Ridge Racer (la première édition, pas la réédition), Shockwave Assault, Smash Court (Tennis), Starblade Alpha
  (2246, 'SCES-00001'), (5284, 'SLES-00071'), (5448, 'SCES-00263'), (5558, 'SCES-00034'),
  -- Star Wars: Rebel Assault II
  (1795, 'SLES-00654'), (6312, 'SLES-00644'), (6313, 'SLES-00643'), (6314, 'SLES-00584'), (6315, 'SLES-00656'),
  -- Tempest X3, The Raven Project, The X-Files (Game), Twisted Metal
  (7264, 'SLES-00316'), (210, 'SLES-00039'), (6816, 'SLES-00519'), (6817, 'SLES-00518'), (256, null), (5961, 'SCES-00061'),
  -- Wing Commander III, Wing Commander IV
  (382, 'SLES-00074'), (6615, 'SLES-00105'), (6616, 'SLES-00104'), (2243, 'SLES-00659'), (6617, 'SLES-00661'), (6618, 'SLES-00660'),
  -- X2
  (6200, null)
)
update public.release r
set case_format = 'double'
from liste l
where r.id = l.release_id
  and r.zone = 'PAL'
  and r.edition_type = 'standard'
  and r.product_code is not distinct from l.product_code
  and r.platform_id = (select id from public.platform where short_name = 'PS1');

-- ---------------------------------------------------------------------
-- Collection publique d'un membre : le nombre de disques et le format du boîtier de chaque
-- version, pour que le boîtier sorti de son étagère soit le bon (boîtier double). Le reste de
-- la fonction est inchangé (20261128102900_public_collection_spines.sql).
-- ---------------------------------------------------------------------
drop function public.public_collection(text);
create function public.public_collection(member text)
returns table (
  status public.item_status, release_id bigint, game_id bigint, game_title text, local_title text,
  zone public.video_zone, edition_type public.edition_type, edition_name text, languages text[], platform text,
  cover_path text, release_date date, condition public.item_condition,
  has_box boolean, has_manual boolean, has_media boolean, has_spine_card boolean, trade_status public.trade_status,
  game_slug text, item_id bigint, product_code text, shelf_position integer,
  spine_path text, back_path text, media_count smallint, case_format public.case_format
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
         (select i.path from public.image i where i.release_id = r.id and i.type = 'back' order by i.id limit 1),
         r.media_count, r.case_format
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
