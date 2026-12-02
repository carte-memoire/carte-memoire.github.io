-- =====================================================================
-- Carte Mémoire · Compilations PlayStation PAL : plusieurs jeux dans une boîte
-- Écrit à la main le 2026-12-02.
--
-- Source des faits : le dossier « Tout savoir sur les jeux PS1 PAL » du forum Gamopat
-- (https://www.gamopat-forum.com/t68428-dossier-tout-savoir-sur-les-jeux-ps1-pal, avril 2014,
-- premier message de kementari et ajouts des membres, pages 1 à 5) : les séries « 2 Jeux /
-- 2 Games / 2 Spiele / 2 Juegos / 2 Giochi » (kementari page 1, gunarf et lesTrésorsdugrenier
-- page 3), §6 (packs de plusieurs jeux) et §7 (collectors). Le forum n'a pas de licence :
-- seuls les faits (tel produit, tels jeux, tel pays) sont repris, rien de son texte.
--
-- Modèle (migration 20261128103100_compilations) : une compilation est UNE version
-- (public.release) rattachée à son premier jeu, avec la liste de tous ses jeux dans
-- public.release_game (positions 1, 2, 3… dans l'ordre de la boîte). Cette liste est écrite
-- dans la même instruction que la version (la contrainte qui la vérifie est différée).
--
-- Ce qui est ajouté, pour chaque produit absent de la base :
--   - la version PAL : type 'compilation' (nom de la série ou du produit quand il est connu :
--     « 2 Games », « Play 4 Fun »…), 'collector' pour la boîte GTA et le Tomb Raider
--     Collectors Edition australien, 'bundle' pour les packs vendus avec un objet (Wargames
--     Pack et ses maquettes Heller, Dragon Ball Z et son distributeur de cartes Cardass) ;
--   - le titre de la boîte : « <nom du produit> : <jeu 1> + <jeu 2>… », avec les titres du pays
--     quand le dossier les donne (Frontschweine, Les Fous du Volant, Cold Blood…) ;
--   - le nombre de disques : la somme de ceux des versions standard PAL des jeux (Driver 2 en
--     a deux) ; langues laissées vides (elles changent d'un jeu à l'autre) ;
--   - le pays : celui de la série (2 Jeux = France, 2 Games = Royaume-Uni, 2 Spiele =
--     Allemagne, 2 Juegos = Espagne, 2 Giochi = Italie), sinon celui que donne le dossier,
--     sinon l'Europe. « Shane Warne Cricket » est le titre australien de Brian Lara Cricket :
--     ce 2 Games est rangé en Australie et Nouvelle-Zélande, comme la version standard de ce titre.
-- SANS image (ScreenScraper ne connaît pas ces boîtes) et SANS code produit (les codes cités
-- sur le forum pour les disques de quelques compilations ne sont pas sûrs).
-- Les titres traduits mènent à la fiche du jeu : Frontschweine = Hogs of War, Cold Blood = In
-- Cold Blood, Les Fous du Volant = Wacky Races, Soul Blade = Soul Edge, Bust-A-Move =
-- Puzzle Bobble, Need for Speed: Porsche 2000 = Porsche Unleashed, Donald Duck: Quack Attack =
-- Goin' Quackers, Mickey's Wild Adventure = Mickey Mania, Le Monde des Bleus 2 = This is
-- Football 2, Final Bout = Dragon Ball GT: Final Bout. Packs Disney : « Mulan » est Disney's
-- Story Studio - Mulan (Legend of Mulan est un jeu Phoenix Games, sans lien avec Disney) et
-- « The Jungle Book » est The Jungle Book Groove Party (le seul jeu du Livre de la jungle sur
-- PlayStation).
--
-- Laissé de côté (voir docs/boitiers-speciaux-ps1-pal.md) :
--   - 2 Games : Who Wants to Be a Millionaire + 2nd Edition : la 2nd Edition a deux fiches en
--     base (who-wants-to-be-a-millionaire-2nd-edition et …-2nd-edition-europe) ;
--   - Metal Gear Solid + Special Missions : deux packs différents et un collector en fourreau
--     d'après le dossier ; un seul est ajouté, on ne sait pas les distinguer ;
--   - les compilations sans contenu connu (Family Games Compendium, Help! Charity Compilation),
--     celles qui ont déjà leur fiche de jeu (Capcom Generations, Final Fantasy Anthology…) et
--     celles que les membres contestent (Tomb Raider III + Soul Reaver, Kirikou + La Panthère rose).
-- Rejouable : une version déjà présente (même premier jeu, zone PAL, même type et même titre
-- de boîte) n'est pas ajoutée deux fois ; un produit dont un jeu manque n'est pas ajouté.
-- =====================================================================

with v(slugs, edition_type, edition_name, local_title, countries) as (values
  -- 2 Games (Royaume-Uni)
  (array['ps1/tomorrow-never-dies', 'ps1/007-the-world-is-not-enough'], 'compilation'::public.edition_type, '2 Games',
    '2 Games: 007 Tomorrow Never Dies + 007 The World Is Not Enough', array['GB']),
  (array['ps1/bob-the-builder-can-we-fix-it', 'ps1/tweenies-game-time'], 'compilation', '2 Games',
    '2 Games: Bob the Builder: Can We Fix It? + Tweenies: Game Time', array['GB']),
  (array['ps1/brian-lara-cricket', 'ps1/jonah-lomu-rugby'], 'compilation', '2 Games',
    '2 Games: Brian Lara Cricket + Jonah Lomu Rugby', array['GB']),
  (array['ps1/brian-lara-cricket', 'ps1/jonah-lomu-rugby'], 'compilation', '2 Games',
    '2 Games: Shane Warne Cricket + Jonah Lomu Rugby', array['AU', 'NZ']),
  (array['ps1/puzzle-bobble-2', 'ps1/puzzle-bobble-3'], 'compilation', '2 Games',
    '2 Games: Bust-A-Move 2 + Bust-A-Move 3 DX', array['GB']),
  (array['ps1/c-12-final-resistance', 'ps1/medievil'], 'compilation', '2 Games',
    '2 Games: C-12: Final Resistance + MediEvil', array['GB']),
  (array['ps1/colin-mcrae-rally-2-0', 'ps1/no-fear-downhill-mountain-biking'], 'compilation', '2 Games',
    '2 Games: Colin McRae Rally 2.0 + No Fear Downhill Mountain Biking', array['GB']),
  (array['ps1/donald-duck-goin-quackers', 'ps1/tigger-s-honey-hunt'], 'compilation', '2 Games',
    '2 Games: Donald Duck: Quack Attack + Tigger''s Honey Hunt', array['GB']),
  (array['ps1/driver-2', 'ps1/driver'], 'compilation', '2 Games',
    '2 Games: Driver 2 + Driver', array['GB']),
  (array['ps1/gran-turismo', 'ps1/motor-toon-grand-prix-2'], 'compilation', '2 Games',
    '2 Games: Gran Turismo + Motor Toon Grand Prix 2', array['GB']),
  (array['ps1/hogs-of-war', 'ps1/worms'], 'compilation', '2 Games',
    '2 Games: Hogs of War + Worms', array['GB']),
  (array['ps1/medal-of-honor', 'ps1/medal-of-honor-underground'], 'compilation', '2 Games',
    '2 Games: Medal of Honor + Medal of Honor: Underground', array['GB']),
  (array['ps1/moto-racer-2', 'ps1/need-for-speed-porsche-unleashed'], 'compilation', '2 Games',
    '2 Games: Moto Racer 2 + Need for Speed: Porsche 2000', array['GB']),
  (array['ps1/rayman', 'ps1/rayman-2-the-great-escape'], 'compilation', '2 Games',
    '2 Games: Rayman + Rayman 2: The Great Escape', array['GB']),
  (array['ps1/tekken', 'ps1/ridge-racer'], 'compilation', '2 Games',
    '2 Games: Tekken + Ridge Racer', array['GB']),
  (array['ps1/toca-world-touring-cars', 'ps1/colin-mcrae-rally'], 'compilation', '2 Games',
    '2 Games: TOCA World Touring Cars + Colin McRae Rally', array['GB']),
  (array['ps1/tom-clancy-s-rainbow-six', 'ps1/tom-clancy-s-rainbow-six-rogue-spear'], 'compilation', '2 Games',
    '2 Games: Tom Clancy''s Rainbow Six + Rainbow Six: Rogue Spear', array['GB']),
  (array['ps1/tomb-raider-iii', 'ps1/tomb-raider-the-last-revelation'], 'compilation', '2 Games',
    '2 Games: Tomb Raider III + Tomb Raider: The Last Revelation', array['GB']),
  (array['ps1/tomb-raider-the-last-revelation', 'ps1/tomb-raider-chronicles'], 'compilation', '2 Games',
    '2 Games: Tomb Raider: The Last Revelation + Tomb Raider Chronicles', array['GB']),
  (array['ps1/v-rally', 'ps1/eagle-one-harrier-attack'], 'compilation', '2 Games',
    '2 Games: V-Rally 97 Championship Edition + Eagle One: Harrier Attack', array['GB']),
  (array['ps1/wacky-races', 'ps1/bugs-bunny-taz-time-busters'], 'compilation', '2 Games',
    '2 Games: Wacky Races + Bugs Bunny & Taz: Time Busters', array['GB']),
  (array['ps1/wipeout-3-special-edition-expansion', 'ps1/destruction-derby-2'], 'compilation', '2 Games',
    '2 Games: WipEout 3 Special Edition + Destruction Derby 2', array['GB']),
  (array['ps1/destruction-derby-raw', 'ps1/porsche-challenge'], 'compilation', '2 Games',
    '2 Games: Destruction Derby Raw + Porsche Challenge', array['GB']),
  -- 2 Jeux (France)
  (array['ps1/tomorrow-never-dies', 'ps1/007-the-world-is-not-enough'], 'compilation', '2 Jeux',
    '2 Jeux : 007 Demain ne meurt jamais + Le monde ne suffit pas', array['FR']),
  (array['ps1/c-12-final-resistance', 'ps1/medievil'], 'compilation', '2 Jeux',
    '2 Jeux : C-12 Final Resistance + MediEvil', array['FR']),
  (array['ps1/driver-2', 'ps1/driver'], 'compilation', '2 Jeux',   -- grand boîtier double
    '2 Jeux : Driver 2 + Driver', array['FR']),
  (array['ps1/hogs-of-war', 'ps1/worms'], 'compilation', '2 Jeux',
    '2 Jeux : Hogs of War + Worms', array['FR']),
  (array['ps1/medal-of-honor', 'ps1/medal-of-honor-underground'], 'compilation', '2 Jeux',
    '2 Jeux : Medal of Honor + Medal of Honor Underground', array['FR']),
  (array['ps1/tomb-raider-iii', 'ps1/tomb-raider-the-last-revelation'], 'compilation', '2 Jeux',
    '2 Jeux : Tomb Raider III + Tomb Raider : La Révélation finale', array['FR']),
  (array['ps1/wacky-races', 'ps1/bugs-bunny-taz-time-busters'], 'compilation', '2 Jeux',
    '2 Jeux : Les Fous du Volant + Bugs Bunny & Taz : La Spirale du Temps', array['FR']),
  (array['ps1/need-for-speed-porsche-unleashed', 'ps1/moto-racer-2'], 'compilation', '2 Jeux',
    '2 Jeux : Need for Speed Porsche 2000 + Moto Racer 2', array['FR']),
  -- 2 Spiele (Allemagne)
  (array['ps1/tomorrow-never-dies', 'ps1/007-the-world-is-not-enough'], 'compilation', '2 Spiele',
    '2 Spiele: 007 Der Morgen stirbt nie + 007 Die Welt ist nicht genug', array['DE']),
  (array['ps1/c-12-final-resistance', 'ps1/medievil'], 'compilation', '2 Spiele',
    '2 Spiele: C-12 Final Resistance + MediEvil', array['DE']),
  (array['ps1/destruction-derby-raw', 'ps1/porsche-challenge'], 'compilation', '2 Spiele',
    '2 Spiele: Destruction Derby Raw + Porsche Challenge', array['DE']),
  (array['ps1/driver-2', 'ps1/driver'], 'compilation', '2 Spiele',
    '2 Spiele: Driver 2 + Driver', array['DE']),
  (array['ps1/gran-turismo', 'ps1/motor-toon-grand-prix-2'], 'compilation', '2 Spiele',
    '2 Spiele: Gran Turismo + Motor Toon Grand Prix 2', array['DE']),
  (array['ps1/hogs-of-war', 'ps1/worms'], 'compilation', '2 Spiele',
    '2 Spiele: Frontschweine + Worms', array['DE']),
  (array['ps1/medal-of-honor', 'ps1/medal-of-honor-underground'], 'compilation', '2 Spiele',
    '2 Spiele: Medal of Honor + Medal of Honor Underground', array['DE']),
  (array['ps1/syphon-filter-2', 'ps1/in-cold-blood'], 'compilation', '2 Spiele',
    '2 Spiele: Syphon Filter 2 + Cold Blood', array['DE']),
  (array['ps1/tekken', 'ps1/ridge-racer'], 'compilation', '2 Spiele',
    '2 Spiele: Tekken + Ridge Racer', array['DE']),
  (array['ps1/tekken-2', 'ps1/soul-edge'], 'compilation', '2 Spiele',
    '2 Spiele: Tekken 2 + Soul Blade', array['DE']),
  (array['ps1/tom-clancy-s-rainbow-six', 'ps1/tom-clancy-s-rainbow-six-rogue-spear'], 'compilation', '2 Spiele',
    '2 Spiele: Tom Clancy''s Rainbow Six + Rainbow Six: Rogue Spear', array['DE']),
  (array['ps1/tomb-raider-iii', 'ps1/tomb-raider-the-last-revelation'], 'compilation', '2 Spiele',
    '2 Spiele: Tomb Raider III + Tomb Raider: The Last Revelation', array['DE']),
  (array['ps1/tomb-raider-the-last-revelation', 'ps1/tomb-raider-chronicles'], 'compilation', '2 Spiele',
    '2 Spiele: Tomb Raider: The Last Revelation + Tomb Raider: Die Chronik', array['DE']),
  (array['ps1/who-wants-to-be-a-millionaire', 'ps1/who-wants-to-be-a-millionaire-2nd-edition-europe'], 'compilation', '2 Spiele',
    '2 Spiele: Wer wird Millionär + Wer wird Millionär 2. Edition', array['DE']),
  (array['ps1/wipeout-3-special-edition-expansion', 'ps1/destruction-derby-2'], 'compilation', '2 Spiele',
    '2 Spiele: WipEout 3 Special Edition + Destruction Derby 2', array['DE']),
  (array['ps1/v-rally', 'ps1/eagle-one-harrier-attack'], 'compilation', '2 Spiele',
    '2 Spiele: V-Rally + Eagle One: Harrier Attack', array['DE']),
  -- 2 Juegos (Espagne)
  (array['ps1/c-12-final-resistance', 'ps1/medievil'], 'compilation', '2 Juegos',
    '2 Juegos: C-12 Final Resistance + MediEvil', array['ES']),
  (array['ps1/hogs-of-war', 'ps1/worms'], 'compilation', '2 Juegos',
    '2 Juegos: Hogs of War + Worms', array['ES']),
  (array['ps1/v-rally', 'ps1/eagle-one-harrier-attack'], 'compilation', '2 Juegos',
    '2 Juegos: V-Rally 97 Championship Edition + Eagle One: Harrier Attack', array['ES']),
  -- 2 Giochi (Italie)
  (array['ps1/hogs-of-war', 'ps1/worms'], 'compilation', '2 Giochi',
    '2 Giochi: Hogs of War + Worms', array['IT']),
  (array['ps1/wipeout-3-special-edition-expansion', 'ps1/destruction-derby-2'], 'compilation', '2 Giochi',
    '2 Giochi: WipEout 3 Special Edition + Destruction Derby 2', array['IT']),
  -- §6 Autres packs de plusieurs jeux
  (array['ps1/vanishing-point', 'ps1/pac-man-world', 'ps1/fighting-force', 'ps1/shadow-man'], 'compilation', 'Play 4 Fun',
    'Play 4 Fun: Vanishing Point + Pac-Man World + Fighting Force + Shadow Man', array['europe']),
  (array['ps1/vanishing-point', 'ps1/rc-revenge', 'ps1/supercross-2000'], 'compilation', 'Velocity X3',
    'Velocity X3: Vanishing Point + RC Revenge + Supercross 2000', array['europe']),
  (array['ps1/gran-turismo', 'ps1/this-is-football-2', 'ps1/c-12-final-resistance'], 'compilation', 'Play Pack Volume 3',
    'Play Pack Volume 3 : Gran Turismo + Le Monde des Bleus 2 + C-12 Final Resistance', array['FR']),  -- Gran Turismo en Platinum
  (array['ps1/ridge-racer-revolution', 'ps1/wwf-war-zone', 'ps1/tomb-raider', 'ps1/toca-touring-car-championship'], 'compilation', 'Help 2001',
    'Help 2001: Ridge Racer Revolution + WWF War Zone + Tomb Raider + TOCA Touring Car Championship', array['europe']),
  (array['ps1/g-police', 'ps1/firebugs', 'ps1/colony-wars'], 'compilation', null,
    'G-Police + Firebugs + Colony Wars', array['europe']),
  (array['ps1/hidden-dangerous', 'ps1/spec-ops-covert-assault', 'ps1/duke-nukem-land-of-the-babes'], 'bundle', 'Wargames Pack',
    'Wargames Pack: Hidden & Dangerous + Spec Ops: Covert Assault + Duke Nukem: Land of the Babes', array['europe']),  -- avec des maquettes Heller
  (array['ps1/disney-s-story-studio-mulan', 'ps1/mickey-mania', 'ps1/disney-s-tarzan'], 'compilation', null,
    'Mulan + Mickey''s Wild Adventure + Tarzan', array['europe']),
  (array['ps1/disney-s-hercules', 'ps1/a-bug-s-life', 'ps1/the-jungle-book-groove-party'], 'compilation', null,
    'Hercules Action Game + A Bug''s Life + The Jungle Book', array['europe']),
  (array['ps1/disney-s-tarzan', 'ps1/disney-s-aladdin-in-nasira-s-revenge', 'ps1/the-emperor-s-new-groove'], 'compilation', null,
    'Tarzan + Aladdin: Nasira''s Revenge + The Emperor''s New Groove', array['europe']),
  (array['ps1/tomb-raider', 'ps1/tomb-raider-ii'], 'compilation', null,
    'Tomb Raider (Platinum) + Tomb Raider II', array['europe']),
  (array['ps1/tomb-raider', 'ps1/tomb-raider-ii'], 'compilation', null,
    'Tomb Raider (Platinum) + Tomb Raider II (Platinum)', array['europe']),
  (array['ps1/metal-gear-solid', 'ps1/metal-gear-solid-vr-missions-metal-gear-solid-special-missio'], 'compilation', null,
    'Metal Gear Solid + Metal Gear Solid: Special Missions', array['europe']),
  (array['ps1/dragon-ball-z-ultimate-battle-22', 'ps1/dragon-ball-gt-final-bout'], 'bundle', 'Distributeur de cartes Cardass',
    'Dragon Ball Z: Ultimate Battle 22 + Dragon Ball GT: Final Bout', array['europe']),
  -- §7 Collectors
  (array['ps1/grand-theft-auto', 'ps1/grand-theft-auto-london-1969', 'ps1/grand-theft-auto-2'], 'collector', null,
    'Grand Theft Auto + Grand Theft Auto: London 1969 + Grand Theft Auto 2', array['europe']),
  -- Australie (et Nouvelle-Zélande)
  (array['ps1/pro-18-world-tour-golf', 'ps1/everybody-s-golf'], 'compilation', 'Golf Twin Pack',
    'Golf Twin Pack: Pro 18 World Tour Golf + Everybody''s Golf', array['AU']),
  (array['ps1/formula-1-98', 'ps1/rollcage'], 'compilation', 'Racing Twin Pack',
    'Racing Twin Pack: Formula 1 98 + Rollcage', array['AU']),
  (array['ps1/tomb-raider', 'ps1/tomb-raider-ii', 'ps1/tomb-raider-iii'], 'collector', 'Collectors Edition',
    'Tomb Raider Collectors Edition: Tomb Raider + Tomb Raider II + Tomb Raider III', array['AU', 'NZ'])  -- 10 000 exemplaires
),
-- Les produits dont tous les jeux sont en base et qui ne le sont pas encore
prod as (
  select v.slugs, v.edition_type, v.edition_name, v.local_title, v.countries, g.id as game_id, p.id as platform_id,
    (select sum(coalesce((select max(r.media_count) from public.release r
                          where r.game_id = gx.id and r.platform_id = p.id and r.zone = 'PAL' and r.edition_type = 'standard'), 1))
     from unnest(v.slugs) s(slug) join public.game gx on gx.slug = s.slug) as media_count
  from v
  join public.game g on g.slug = v.slugs[1]
  cross join (select id from public.platform where short_name = 'PS1') p
  where (select count(*) from unnest(v.slugs) s(slug) join public.game gx on gx.slug = s.slug) = cardinality(v.slugs)
    and not exists (
      select 1 from public.release r
      where r.game_id = g.id and r.platform_id = p.id and r.zone = 'PAL'
        and r.edition_type = v.edition_type and r.local_title = v.local_title
    )
),
created as (
  insert into public.release (game_id, platform_id, local_title, zone, edition_type, edition_name, media_count, languages)
  select game_id, platform_id, local_title, 'PAL', edition_type, edition_name, media_count, '{}'
  from prod
  returning id, game_id, local_title
),
regions as (
  insert into public.release_region (release_id, region_id)
  select c.id, rg.id
  from created c
  join prod on prod.game_id = c.game_id and prod.local_title = c.local_title
  cross join lateral unnest(prod.countries) k(code)
  join public.region rg on rg.code = k.code
  returning release_id
)
-- La liste des jeux, dans la même instruction : release.game_id en position 1
insert into public.release_game (release_id, game_id, position)
select c.id, g.id, s.pos::smallint
from created c
join prod on prod.game_id = c.game_id and prod.local_title = c.local_title
cross join lateral unnest(prod.slugs) with ordinality s(slug, pos)
join public.game g on g.slug = s.slug;
