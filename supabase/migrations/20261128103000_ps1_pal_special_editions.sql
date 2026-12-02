-- =====================================================================
-- Carte Mémoire · Versions spéciales PlayStation PAL : packs, collectors, éditions budget
-- Écrit à la main le 2026-12-02.
--
-- Source des faits : le dossier « Tout savoir sur les jeux PS1 PAL » du forum Gamopat
-- (https://www.gamopat-forum.com/t68428-dossier-tout-savoir-sur-les-jeux-ps1-pal, avril 2014,
-- premier message de kementari et ajouts des membres, pages 1 à 5) : §6 (jeux vendus avec un
-- accessoire), §7 (collectors), §8 (éditions budget) et les listes ajoutées par les membres
-- (collection de darksonic872, page 4). Le forum n'a pas de licence : seuls les faits
-- (tel jeu, telle édition, tel contenu) sont repris, rien de son texte.
--
-- Ce qui est ajouté : une version par pack, collector ou réédition budget absent de la base,
-- SANS image (ScreenScraper ne connaît que la boîte standard) et SANS code produit (le dossier
-- n'en donne pas ; le disque d'un pack ou d'une réédition est en général celui du jeu, mais rien
-- ne le garantit pour chaque cas). Le nom de l'édition reprend le nom du produit quand il est
-- connu (Combo Pack, Power Pack, Quadripack, Premium Package…), sinon le contenu du pack ;
-- « Memory Card » est le nom de l'accessoire Sony, imprimé ainsi sur les boîtes PAL.
-- Un collector sans nom connu reste sans nom : le site affiche alors « Collector ».
--
-- Chaque version reprend de la version standard PAL du jeu (celle du même pays si elle existe,
-- sinon l'européenne) : le titre de la boîte, le nombre de disques et les langues du disque.
-- Une réédition est rattachée à cette version standard (reissue_of).
--
-- Laissé de côté (voir docs/boitiers-speciaux-ps1-pal.md et le message du commit) :
--   - les compilations (plusieurs jeux dans une boîte : « 2 jeux / 2 Games / 2 Spiele », Play 4
--     Fun, Velocity X3, packs Disney, Tomb Raider + Tomb Raider 2, GTA collector, Metal Gear
--     Solid + Special Missions, Dragon Ball Z Ultimate Battle 22 + Final Bout…) : le modèle
--     actuel rattache une version à UN jeu ; décision à prendre ;
--   - les jeux absents de la base ou ambigus : Casper (deux jeux possibles), Player Manager
--     (trois jeux possibles), Disney Éveil avec Winnie (jeu non identifié), Ballistic (absent
--     de la base) ;
--   - les doublons déjà en base (148 Platinum PAL, les 3 packs Multitap).
-- Rejouable : une version déjà présente (même jeu, zone PAL, même type et même nom
-- d'édition) n'est pas ajoutée deux fois.
-- =====================================================================

with v(slug, edition_type, edition_name, country) as (values
  -- §6 Combo Packs : le jeu et la pochette de rangement de CD officielle PlayStation
  ('ps1/bust-a-groove', 'bundle'::public.edition_type, 'Combo Pack', 'europe'),
  ('ps1/cool-boarders-3', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/crash-bandicoot-warped', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/crash-team-racing', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/formula-one-99', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/gran-turismo', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/disney-s-hercules', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/spyro-the-dragon', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/spyro-2-ripto-s-rage', 'bundle', 'Combo Pack', 'europe'),        -- pochette à l'effigie de Spyro
  ('ps1/disney-s-tarzan', 'bundle', 'Combo Pack', 'europe'),
  ('ps1/tekken-3', 'bundle', 'Combo Pack', 'europe'),
  -- §6 Packs manette
  ('ps1/ape-escape', 'bundle', 'Manette DualShock', 'europe'),
  ('ps1/asteroids', 'bundle', 'Power Pack', 'europe'),                    -- avec un joystick type arcade
  ('ps1/beatmania-europe', 'bundle', 'Contrôleur Beatmania', 'europe'),  -- clavier et platine
  ('ps1/dance-uk', 'bundle', 'Tapis de danse', 'GB'),
  ('ps1/wacky-races', 'bundle', 'Manette', 'europe'),                     -- manette aux couleurs du jeu
  ('ps1/looney-tunes-racing', 'bundle', 'Manette', 'europe'),
  ('ps1/puchi-carat', 'bundle', 'Manette', 'europe'),                     -- manette dédiée au jeu
  ('ps1/r4-ridge-racer-type-4', 'bundle', 'Jogcon', 'europe'),
  ('ps1/tomb-raider', 'bundle', 'Turbo Pad + Memory Card', 'europe'),     -- le jeu en édition Platinum
  ('ps1/tomb-raider-iii', 'bundle', 'Turbo Pad', 'europe'),
  ('ps1/wu-tang-shaolin-style', 'bundle', 'Manette', 'europe'),
  -- §6 Packs pistolet
  ('ps1/die-hard-trilogy', 'bundle', 'Scorpion', 'europe'),
  ('ps1/die-hard-trilogy-2-viva-las-vegas', 'bundle', 'Scorpion', 'europe'),
  ('ps1/ghoul-panic', 'bundle', 'G-Con 45', 'europe'),
  ('ps1/maximum-force', 'bundle', 'Pistolet', 'europe'),
  ('ps1/point-blank', 'bundle', 'G-Con 45', 'europe'),
  ('ps1/point-blank-2', 'bundle', 'G-Con 45', 'europe'),
  ('ps1/time-crisis', 'bundle', 'G-Con 45', 'europe'),
  ('ps1/time-crisis-project-titan', 'bundle', 'G-Con 45', 'europe'),
  -- §6 Packs carte mémoire
  ('ps1/gran-turismo-2', 'bundle', 'Memory Card', 'europe'),
  ('ps1/this-is-football', 'bundle', 'Memory Card', 'FR'),                -- Le Monde des Bleus
  ('ps1/v-rally-2', 'bundle', 'Memory Card', 'europe'),                   -- carte mémoire en forme de voiture
  -- §6 Blisters et autres packs
  ('ps1/adibou-et-l-ombre-verte', 'bundle', 'Kid Shock + Memory Card', 'FR'),
  ('ps1/adibou-et-l-ombre-verte', 'bundle', 'Manette + Memory Card + lunchbox', 'FR'),
  ('ps1/beyblade-let-it-rip', 'bundle', 'Montre-chrono', 'europe'),
  ('ps1/beyblade-let-it-rip', 'bundle', 'Mega Pack', 'DE'),               -- casquette et sac
  ('ps1/disney-s-learning-with-mickey', 'bundle', 'Manette + Memory Card', 'FR'),  -- Disney Éveil avec Mickey
  ('ps1/treasure-planet', 'bundle', 'Manette + Memory Card', 'europe'),
  ('ps1/lilo-stitch-trouble-in-paradise', 'bundle', 'Manette + Memory Card', 'europe'),
  ('ps1/oddworld-abe-s-exoddus', 'bundle', 'Manette + Memory Card', 'europe'),
  ('ps1/disney-s-peter-pan-in-return-to-neverland', 'bundle', 'Manette + Memory Card', 'europe'),
  ('ps1/rayman', 'bundle', 'Quadripack', 'europe'),                       -- Rayman Platinum, manette, Memory Card, stylo
  ('ps1/hidden-dangerous', 'bundle', 'Cassette VHS Il faut sauver le soldat Ryan', 'europe'),
  ('ps1/the-jungle-book-groove-party', 'bundle', 'Tapis de danse', 'europe'),
  ('ps1/jim-henson-s-the-hoobs', 'bundle', 'Playtime Gift Set', 'GB'),     -- avec une peluche
  ('ps1/tigger-s-honey-hunt', 'bundle', 'Montre Winnie', 'europe'),
  -- §7 Collectors
  ('ps1/breath-of-fire-iii', 'collector', 'Special Edition', 'DE'),       -- figurine, pin's, t-shirt
  ('ps1/driver-2', 'collector', 'Limited Edition', 'europe'),             -- porte-clé, stylo, cartes postales, CD de musique
  ('ps1/final-fantasy-viii', 'collector', null, 'europe'),                -- t-shirt, Memory Card blanche, autocollants, poster
  ('ps1/formula-1-championship-edition', 'collector', 'Limited Edition', 'GB'),  -- Formula 1 97, boîte à haut-parleur, gagnée à un concours
  ('ps1/metal-gear-solid', 'collector', 'Premium Package', 'europe'),     -- bande originale, t-shirt, plaques, poster…
  ('ps1/r4-ridge-racer-type-4', 'collector', null, 'europe'),             -- casquette, t-shirt, autocollants
  ('ps1/wild-9', 'collector', 'Limited Edition', 'europe'),               -- t-shirt PlayStation
  ('ps1/world-cup-98', 'collector', 'Fan Edition', 'europe'),             -- appareil photo jetable et objets de supporter
  ('ps1/shadow-man', 'collector', null, 'europe'),                        -- coffret en édition limitée (page 2)
  -- §8 Éditions budget
  ('ps1/moto-racer-2', 'reissue', 'Platinum', 'europe'),
  ('ps1/bloody-roar-2', 'reissue', 'White Label', 'europe'),
  ('ps1/resident-evil', 'reissue', 'White Label', 'europe'),
  ('ps1/street-fighter-collection-2', 'reissue', 'White Label', 'europe'),
  ('ps1/roadsters', 'reissue', 'White Label', 'europe'),
  ('ps1/bomberman-fantasy-race', 'reissue', 'Value Series', 'europe'),
  ('ps1/populous-the-beginning', 'reissue', 'Value Series', 'europe'),
  ('ps1/micro-machines-v3', 'reissue', 'Value Series', 'europe'),
  ('ps1/shanghai-true-valor', 'reissue', 'Value Series', 'europe'),
  ('ps1/worms', 'reissue', 'Value Series', 'europe'),
  ('ps1/alundra-2', 'reissue', 'Collection Légendes', 'FR'),
  ('ps1/quake-ii', 'reissue', 'Collection Légendes', 'FR'),
  ('ps1/jade-cocoon-story-of-the-tamamayu', 'reissue', 'Ubisoft Exclusive', 'FR'),
  ('ps1/tom-clancy-s-rainbow-six', 'reissue', 'Ubisoft Exclusive', 'FR'),
  ('ps1/carmageddon', 'reissue', 'Ubisoft Exclusive', 'FR'),
  ('ps1/hogs-of-war', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/v-rally', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/gekido', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/lucky-luke-western-fever', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/test-drive-le-mans', 'reissue', 'Best of Infogrames', 'europe'),  -- 24 Heures du Mans
  ('ps1/eagle-one-harrier-attack', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/demolition-racer', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/doom', 'reissue', 'Best of Infogrames', 'europe'),
  ('ps1/street-sk8er', 'reissue', 'EA Classics', 'europe'),             -- Street Skater en Europe
  ('ps1/lucky-luke', 'reissue', 'La collection de tes héros favoris', 'FR'),
  ('ps1/asterix', 'reissue', 'La collection de tes héros favoris', 'FR'), -- Astérix : La Bataille des Gaules
  ('ps1/bugs-bunny-lost-in-time', 'reissue', 'La collection de tes héros favoris', 'FR'),
  ('ps1/the-smurfs', 'reissue', 'La collection de tes héros favoris', 'FR'),
  ('ps1/future-racer', 'reissue', 'Pocket Price', 'europe'),
  ('ps1/silent-bomber', 'reissue', 'Play It', 'europe'),
  ('ps1/guilty-gear', 'reissue', 'Play It', 'europe'),
  ('ps1/hogs-of-war', 'reissue', 'Zoo Classics', 'europe'),
  ('ps1/legacy-of-kain-soul-reaver', 'reissue', 'Ricochet', 'europe'),
  ('ps1/urban-chaos', 'reissue', 'Ricochet', 'europe'),
  ('ps1/fighting-force-2', 'reissue', 'Ricochet', 'europe')
),
-- La version standard PAL qui sert de modèle : même pays, sinon Europe, sinon sans pays
base as (
  select v.slug, v.edition_type, v.edition_name, g.id as game_id, g.title as game_title, p.id as platform_id,
    b.id as base_id, b.local_title, b.media_count, b.languages
  from v
  join public.game g on g.slug = v.slug
  cross join (select id from public.platform where short_name = 'PS1') p
  left join lateral (
    select r.id, r.local_title, r.media_count, r.languages
    from public.release r
    left join lateral (
      select array_agg(rg.code) as codes
      from public.release_region rr join public.region rg on rg.id = rr.region_id
      where rr.release_id = r.id
    ) c on true
    where r.game_id = g.id and r.platform_id = p.id and r.zone = 'PAL' and r.edition_type = 'standard'
    order by (v.country = any(coalesce(c.codes, '{}'))) desc,
             ('europe' = any(coalesce(c.codes, '{}'))) desc,
             (c.codes is null) desc,
             r.id
    limit 1
  ) b on true
  where not exists (
    select 1 from public.release r
    where r.game_id = g.id and r.platform_id = p.id and r.zone = 'PAL'
      and r.edition_type = v.edition_type
      and lower(coalesce(r.edition_name, '')) = lower(coalesce(v.edition_name, ''))
  )
),
created as (
  insert into public.release (game_id, platform_id, reissue_of, local_title, zone, edition_type, edition_name, media_count, languages)
  select game_id, platform_id,
    case when edition_type = 'reissue' then base_id end,
    coalesce(local_title, game_title), 'PAL', edition_type, edition_name,
    coalesce(media_count, 1), coalesce(languages, '{}')
  from base
  returning id, game_id, edition_type, edition_name
)
insert into public.release_region (release_id, region_id)
select c.id, rg.id
from created c
join public.game g on g.id = c.game_id
join v on v.slug = g.slug and v.edition_type = c.edition_type and v.edition_name is not distinct from c.edition_name
join public.region rg on rg.code = v.country;
