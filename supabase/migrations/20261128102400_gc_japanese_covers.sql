-- =====================================================================
-- Carte Mémoire · Jaquettes japonaises GameCube fausses (audit du 1er décembre 2026)
--
-- Les 141 versions japonaises GameCube qui ont une jaquette ont été contrôlées une à une : 52
-- montrent une autre boîte que la boîte japonaise (bandeau japonais en bas, mentions de
-- sauvegarde, code DOL-…-JPN, classification CERO) :
--   - 38 boîtes américaines (classification ESRB : Super Smash Bros. Melee, Super Monkey Ball 2,
--     1080° Avalanche, SSX 3…) et 12 boîtes européennes (PEGI, mention PAL : V-Rally 3, Pac-Man
--     Vs., Robots…) ;
--   - le dos d'une boîte (Virtua Striker 3) et la couverture d'un guide (Pikmin 2).
-- La faute vient de la source : chez libretro-thumbnails, les fichiers « (Japan) » de ces jeux
-- contiennent la boîte américaine ou européenne (vérifié sur Super Monkey Ball 2, SSX 3 et Crazy
-- Taxi). Aucune source libre n'a les bonnes : ces jaquettes sont retirées. Les versions passent
-- dans « Jaquettes manquantes » (modération) et affichent en attendant la jaquette provisoire
-- d'une autre version du jeu, avec son encart de langue ; les membres peuvent proposer la vraie.
--
-- Seules les images importées (sans auteur) et rattachées à une version japonaise GameCube sont
-- retirées. Le retrait est inscrit dans l'historique des modifications (annulable) ; les
-- fichiers restent dans le stockage (liste pour les supprimer : exports/jaquettes-gc-japon-
-- fausses.txt). Sans ces images (base de test), rien n'est fait.
-- =====================================================================

delete from public.image i
using public.release r, public.platform p, public.game g,
  (values
  ('releases/30527/front.webp'   , 'Super Monkey Ball'),
  ('releases/30559/front.webp'   , 'NBA Street V3'),
  ('releases/30613/front.webp'   , 'Fight Night Round 2'),
  ('releases/30629/front.webp'   , 'V-Rally 3'),
  ('releases/30634/front.webp'   , 'Pac-Man Vs.'),
  ('releases/30680/front.webp'   , 'Need for Speed: Underground'),
  ('releases/30704/front.webp'   , 'The Urbz: Sims in the City'),
  ('releases/30708/front.webp'   , 'Need for Speed: Most Wanted'),
  ('releases/30731/front.webp'   , 'Disney Sports Basketball'),
  ('releases/30742/front.webp'   , 'NBA Street'),
  ('releases/30751/front.webp'   , 'SSX 3'),
  ('releases/30754/front.webp'   , 'Phantasy Star Online Episode III: C.A.R.D. Revolution'),
  ('releases/30761/front.webp'   , 'Super Smash Bros. Melee'),
  ('releases/30768/front.webp'   , 'Super Monkey Ball 2'),
  ('releases/30770/front.webp'   , 'Space Raiders'),
  ('releases/30804/front.webp'   , 'Enter the Matrix'),
  ('releases/30807/front.webp'   , 'FIFA Football 2002'),
  ('releases/30826/front.webp'   , 'NBA Courtside 2002'),
  ('releases/30865/front.webp'   , 'SSX Tricky'),
  ('releases/30902/front.webp'   , 'Need for Speed: Underground 2'),
  ('releases/30946/front.webp'   , 'Spider-Man'),
  ('releases/31012/front.webp'   , 'Crazy Taxi'),
  ('releases/31042/front.webp'   , 'Tetris Worlds'),
  ('releases/31062/front.webp'   , 'Custom Robo'),
  ('releases/31107/front.webp'   , 'Donkey Konga'),
  ('releases/31113/front.webp'   , '1080° Avalanche'),
  ('releases/31145/front.webp'   , 'Sonic Gems Collection'),
  ('releases/31146/front.webp'   , 'Road Trip: The Arcade Edition'),
  ('releases/31150/front.webp'   , 'Harry Potter: Quidditch World Cup'),
  ('releases/31171/front.webp'   , 'Robots'),
  ('releases/31201/front.webp'   , 'Chibi-Robo!'),
  ('releases/31210/front.webp'   , 'Sega Soccer Slam'),
  ('releases/31216/front.webp'   , 'Pikmin 2'),
  ('releases/31241/front.webp'   , 'Auto Modellista'),
  ('releases/31364/front.webp'   , 'Disney Sports Skateboarding'),
  ('releases/31377/front.webp'   , 'Disney Sports Soccer'),
  ('releases/31388/front.webp'   , 'Evolution Skateboarding'),
  ('releases/31393/front.webp'   , 'The Sims'),
  ('releases/31423/front.webp'   , 'Wave Race: Blue Storm'),
  ('releases/31433/front.webp'   , 'Capcom vs. SNK 2 EO'),
  ('releases/31452/front.webp'   , 'Beach Spikers'),
  ('releases/31467/front.webp'   , 'Sonic Mega Collection'),
  ('releases/31534/front.webp'   , 'Star Wars: The Clone Wars'),
  ('releases/31588/front.webp'   , 'Medal of Honor: Rising Sun'),
  ('releases/31590/front.webp'   , 'WWE WrestleMania X8'),
  ('releases/31599/front.webp'   , 'Odama'),
  ('releases/31614/front.webp'   , 'Virtua Striker 3'),
  ('releases/31647/front.webp'   , 'Tony Hawk''s Pro Skater 3'),
  ('releases/31683/front.webp'   , 'Sonic Adventure 2: Battle'),
  ('releases/31688/front.webp'   , 'All-Star Baseball 2003'),
  ('releases/31719/front.webp'   , 'WWE WrestleMania XIX'),
  ('releases/31726/front.webp'   , 'Mission: Impossible – Operation Surma')
  ) as faux(path, title)
where i.path = faux.path and i.type = 'front' and i.uploaded_by is null
  and r.id = i.release_id and p.id = r.platform_id and g.id = r.game_id
  and p.short_name = 'GC' and r.zone = 'NTSC-J' and g.title = faux.title;
