-- =====================================================================
-- Carte Mémoire · Résumés des jeux : introduction des articles de Wikipédia en français
-- Fichier GÉNÉRÉ par scripts/import-summaries.mjs le 2026-12-01 : ne pas modifier à la main.
--
-- Textes issus de Wikipédia en français, licence CC BY-SA 4.0
--   https://creativecommons.org/licenses/by-sa/4.0/deed.fr
-- Chaque résumé garde l'adresse de son article (game.summary_source), affichée
-- sur la fiche du jeu. Auteurs : voir l'historique de chaque article.
--
-- 107 résumés. Un résumé déjà présent n'est jamais écrasé.
-- =====================================================================

create temporary table import_summary (wikidata_id text primary key, summary text not null, source text not null);

insert into import_summary (wikidata_id, summary, source) values
  ('Q5229396', 'Dave Mirra Freestyle BMX est un jeu vidéo de sport sorti en 2000, développé par Z-Axis Games et commercialisé par Acclaim Entertainment. Le jeu propose à l''utilisateur d''incarner Dave Mirra ainsi que d''autres professionnels du BMX.

Le jeu vidéo est accompagné d''une bande son à la coloration punk hardcore incluant des titres de Sublime, Cypress Hill ou encore Rancid.

Il a pour suite Dave Mirra Freestyle BMX 2 et Dave Mirra Freestyle BMX 3.', 'https://fr.wikipedia.org/wiki/Dave_Mirra_Freestyle_BMX'),
  ('Q7162104', 'Pen Pen, ou Pen Pen TriIcelon en Amérique du Nord, est un jeu vidéo de course fantaisiste développé par General Entertainment, et édité au Japon par General Entertainment, et par Infogrames en Amérique du Nord et en Europe, sorti au Japon le 27 novembre 1998 et en 1999 dans les autres territoires sur Dreamcast. Ce fut un des jeux de lancement de la console au Japon, aux États-Unis et en Europe.', 'https://fr.wikipedia.org/wiki/Pen_Pen_(jeu_vid%C3%A9o)'),
  ('Q374102', 'Outtrigger est un jeu vidéo de tir à la première personne et de tir à la troisième personne développé par Sega-AM2 et édité par Sega, sorti en 1999 sur borne d''arcade et Dreamcast.', 'https://fr.wikipedia.org/wiki/Outtrigger'),
  ('Q361644', 'Starlancer est un jeu vidéo de combat spatial développé par Digital Anvil et édité par Microsoft. Il est sorti en 2000 sur PC et sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Starlancer'),
  ('Q2141943', 'Samba de Amigo est un jeu vidéo de rythme développé par Sonic Team et édité par Sega, se jouant avec des maracas, sorti sur arcade (système Naomi) en 1999 puis porté sur Dreamcast en 2000.

Une nouvelle version du jeu sur Wii a été présentée lors de la Japan Expo en juillet 2008, où les maracas sont remplacés par deux wiimotes ou le combiné wiimote/nunchuk.

Une suite appelé Samba de Amigo: Party Central est sorti en 2023 sur Nintendo Switch.

Le personnage d''Amigo apparaît comme personnage jouable dans: Sega Superstars Tennis, Sonic Riders: Zero Gravity, Sonic & Sega All-Stars Racing, Sonic & All-Stars Racing Transformed et Sonic Racing: Crossworlds.', 'https://fr.wikipedia.org/wiki/Samba_de_Amigo'),
  ('Q2084882', 'Phantasy Star Online (souvent abrégé en PSO) est un jeu de rôle en ligne massivement multijoueur sorti sur Dreamcast en l''an 2000 au Japon et début 2001 en Europe et aux États-Unis. Il est souvent considéré comme le premier vrai jeu du genre sur console. Après de nombreux jeux sortis dans cette catégorie au cours des années suivantes, les joueurs le catégorisent plutôt comme un hack and slash.

Un deuxième épisode, Phantasy Star Online ver.2 sortira par la suite sur la même machine. La Dreamcast arrivant alors en fin de vie, le jeu sera porté sur de nombreuses autres consoles et verra naître d''autres suites.', 'https://fr.wikipedia.org/wiki/Phantasy_Star_Online'),
  ('Q2201064', 'Crazy Taxi 2 est un jeu vidéo de la série Crazy Taxi. Cet épisode n''est sorti que sur Dreamcast à l''origine et fut porté avec le titre Crazy Taxi dans Crazy Taxi: Fare Wars sur PlayStation Portable.

Les deux villes disponibles sont « Around Apple » et « Small Apple », inspirées de la ville de New York. Il est possible de jouer avec quatre nouveaux personnages, cependant les quatre du premier jeu (Crazy Taxi) sont également présents. La nouveauté réside dans la possibilité de prendre plusieurs clients en même temps à bord du taxi et de sauter pour emprunter des raccourcis. La bande-son est une nouvelle fois composée de titres des groupes The Offspring et Bad Religion.', 'https://fr.wikipedia.org/wiki/Crazy_Taxi_2'),
  ('Q2073660', 'NBA 2K est un jeu vidéo de basket-ball développé par Visual Concepts et édité par Sega Sports sorti en 1999 sur PC et Dreamcast.

C''est le premier épisode de la franchise 2K et est le principal concurrent de NBA Live 2000.', 'https://fr.wikipedia.org/wiki/NBA_2K_(jeu_vid%C3%A9o)'),
  ('Q3504219', 'Super Magnetic Neo (Super Magnetic "NiuNiu" au Japon) est un jeu de plates-formes 3D développé pour la console de jeux vidéo Dreamcast. Il a été développé par Genki et édité par Crave Entertainment.', 'https://fr.wikipedia.org/wiki/Super_Magnetic_Neo'),
  ('Q3492791', 'Spawn: In the Demon''s Hand est un jeu vidéo d''action développé et édité par Capcom en février 2000 sur système d''arcade Naomi. Le jeu est basé sur le comics Spawn. Il a été porté sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Spawn:_In_the_Demon%27s_Hand'),
  ('Q3575277', 'Zero Gunner 2 est un jeu vidéo de type shoot ''em up à scrolling vertical développé par Psikyo et commercialisé en 2001 sur borne d''arcade et Dreamcast. C''est la suite du jeu Zero Gunner.', 'https://fr.wikipedia.org/wiki/Zero_Gunner_2'),
  ('Q3539036', 'TrickStyle est un jeu vidéo de course futuriste sorti en 1999 sur Dreamcast et PC. Le jeu a été développé par Criterion Games et édité par Acclaim Entertainment.', 'https://fr.wikipedia.org/wiki/TrickStyle'),
  ('Q3377799', 'Sega Marine Fishing est un jeu vidéo de pêche, développé par Wow Entertainment et édité par Sega, sorti en 1999 sur borne d''arcade, Dreamcast et Windows.', 'https://fr.wikipedia.org/wiki/Sega_Marine_Fishing'),
  ('Q3282498', 'WWF Royal Rumble est un jeu vidéo de catch professionnel commercialisé en 2000 sur borne d''arcade et sur console Dreamcast. THQ développe le jeu sur Dreamcast, tandis que Sega développe la version pour arcades. Il est basé sur l''univers de la promotion américaine de catch World Wrestling Federation et son Royal Rumble. Yuke''s, créateur de la série des jeux vidéo WWF SmackDown! s''est occupé du Royal Rumble, qui comporte maximum neuf catcheurs en simultanée. La version Dreamcast du jeu a été moyennement accueillie.', 'https://fr.wikipedia.org/wiki/WWF_Royal_Rumble_(jeu_vid%C3%A9o,_2000)'),
  ('Q3788894', 'Real Sound ~Kaze no Regret~ est un jeu audio développé par Warp et publié par Sega en 1997 sur Sega Saturn. Il est ensuite porté au Dreamcast en 1999.

Kaze no Regret a la particularité de n''utiliser aucune représentation visuelle; tout est sonore, y compris l''écran titre. Le format a des similarités avec le théâtre radiophonique, puisque le contenu est scénaristique, mais le réalisateur Kenji Iino prend ses distances de l''environnement contraignant d''une pièce de théâtre et met en avant-plant une atmosphère auditive qui englobe et dépeint chaque scène. Iino tente de créer un naturalisme sonore: tous les sons dans le jeu sont des enregistrements binauraux et aucune synthèse sonore n''est employée. Les scènes sont entrecoupées par la bande-son originale et l''environnement est dépeint à chaque début de scène pour faire place à un dialogue qui mène du son au mot sans pour autant tomber dans les conventions du théâtre.', 'https://fr.wikipedia.org/wiki/Real_Sound:_Kaze_no_Regret'),
  ('Q3391710', 'Plasma Sword: Nightmare of Bilstein (Star Gladiator 2: Nightmare of Bilstein au Japon) est un jeu vidéo de combat développé et édité par Capcom en 1998 sur système d''arcade ZN-2. C''est le deuxième jeu de la série Star Gladiator.', 'https://fr.wikipedia.org/wiki/Plasma_Sword:_Nightmare_of_Bilstein'),
  ('Q3536019', 'Toy Racer est un jeu vidéo de course sorti exclusivement sur Dreamcast. Il s''appuie sur l''univers du jeu Toy Commander sorti un peu plus tôt sur la même console. Il est sorti uniquement en Europe.

Le jeu était jouable jusqu''à quatre simultanément, que ce soit hors ligne ou en ligne, via la Dream Arena. L''intérêt du jeu était d''ailleurs essentiellement basé sur le mode multijoueur, puisque les seuls modes disponibles en solo étaient l''entraînement et le contre-la-montre (il était donc impossible d''affronter des adversaires contrôlés par la console).

Toy Racer avait pour particularité d''être vendu à bas prix (69 FF) et la marge de Sega était reversée à des œuvres humanitaires. Par ailleurs, lors d''une interview accordée au magazine Dreamzone à l''occasion de la sortie de Quake III Arena, Frédérick Raynal a confié que Toy Racer avait été créé dans le seul but d''inaugurer et de tester les serveurs européens de Quake III, ce qui explique le nombre réduit de véhicules et de circuits, ainsi que l''absence d''IA.', 'https://fr.wikipedia.org/wiki/Toy_Racer'),
  ('Q3477717', 'Sega GT, ou Sega GT: Homologation Special au Japon, est un jeu vidéo de course automobile développé par Sega Wow. Il sort sur Dreamcast en 2000, puis fait l''objet d''une adaptation sur Windows en 2001.

Conçu pour concurrencer la série Gran Turismo de Sony, le jeu propose une expérience orientée vers la simulation automobile, reposant notamment sur l''acquisition, l''amélioration et la personnalisation de véhicules.

Il connaît une suite, Sega GT 2002, sortie sur Xbox en 2002, elle-même suivie d''une édition enrichie intitulée Sega GT Online, commercialisée à partir de 2003 et intégrant notamment un mode multijoueur en ligne.', 'https://fr.wikipedia.org/wiki/Sega_GT'),
  ('Q3469417', 'Sakura Taisen est un jeu vidéo mêlant Tactical RPG et simulation de drague sorti à l''origine sur Saturn en 1996.

Décliné en plusieurs jeux "principaux", autres jeux plus annexes, un film, une série télévisée, plusieurs séries d''OAV, un manga, des comédies musicales et de nombreux CD de chansons dérivées.', 'https://fr.wikipedia.org/wiki/Sakura_Taisen'),
  ('Q3477711', 'Sega Extreme Sports est un jeu vidéo de sport sorti en 2000 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Sega_Extreme_Sports'),
  ('Q535170', 'Tech Romancer est un jeu vidéo de combat développé et édité par Capcom en septembre 1998 sur système d''arcade ZN-2.', 'https://fr.wikipedia.org/wiki/Tech_Romancer'),
  ('Q3477704', 'Sega Bass Fishing 2 est un jeu vidéo de pêche, développé par Wow Entertainment et édité par Sega, sorti en 2001 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Sega_Bass_Fishing_2'),
  ('Q599915', 'Dynamite Cop, connu au Japon sous le titre Dynamite Deka 2, est un beat them all sorti d''abord sur borne d''arcade en 1998, puis porté sur Dreamcast en 1999. Il s''agit de la suite de Die Hard Arcade (ou Dynamite Deka) sorti sur borne d''arcade et sur Saturn.', 'https://fr.wikipedia.org/wiki/Dynamite_Cop'),
  ('Q16267028', 'World Series Baseball 2K2 est un jeu vidéo de sport de type baseball sorti exclusivement sur Dreamcast le 13 août 2001 en Amérique du Nord, puis le 18 avril 2002 au Japon. Il a été développé par Visual Concepts et édité par Sega sous licence MLB.

Le jeu fait partie de la série World Series Baseball, dont il constitue le second épisode sur Dreamcast, après World Series Baseball 2K1. Il s''agit également du dernier titre de la série à être sorti sur une console Sega, l''épisode suivant, World Series Baseball, étant cette fois proposé sur Xbox.', 'https://fr.wikipedia.org/wiki/World_Series_Baseball_2K2'),
  ('Q67390533', 'NHL 2K est un jeu vidéo de hockey sur glace développé par Black Box Games et édité par Sega. Le jeu sort en 2000 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/NHL_2K_(jeu_vid%C3%A9o,_2000)'),
  ('Q51597158', 'Virtua Striker 2 est un jeu vidéo de football développé et édité par Sega, sorti en 1997 sur borne d''arcade et Dreamcast.', 'https://fr.wikipedia.org/wiki/Virtua_Striker_2'),
  ('Q2402777', 'Power Stone 2 est un jeu vidéo de combat développé et édité par Capcom en 1999 sur système d''arcade Naomi. C''est la suite de Power Stone, sortie en 1999 sur Dreamcast. Il a été porté sur Dreamcast, puis sur PlayStation Portable en 2006.', 'https://fr.wikipedia.org/wiki/Power_Stone_2'),
  ('Q2584289', 'The House of the Dead 2 est un jeu vidéo d''arcade de tir au pistolet optique développé par Sega-AM1, sorti en 1998 sur borne d''arcade et porté sur Dreamcast en 1999, sur PC (Windows) en 2001 et sur Wii en 2008. Le jeu a reçu le label Sega All Stars sur Dreamcast. Le jeu est également intégralement jouable dans The House of the Dead III en tant que bonus déblocable.

Un « remake » du jeu est prévu au printemps 2025.', 'https://fr.wikipedia.org/wiki/The_House_of_the_Dead_2'),
  ('Q2388752', 'Sega Bass Fishing est un jeu vidéo de pêche, développé par Wow Entertainment et édité par Sega, sorti en 1997 sur borne d''arcade (Model 3). Le jeu fut porté sur Dreamcast, Windows et Wii par SIMS. En octobre 2011, le titre fut porté sur Xbox 360 et Playstation 3 via une version téléchargeable. Le jeu a reçu le label Sega All Stars sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Sega_Bass_Fishing'),
  ('Q2345230', 'Sonic Shuffle est un jeu vidéo sorti sur la Sega Dreamcast et fut la réponse de Sega au jeu party-game de Nintendo, Mario Party. Ce jeu a été développé par Hudson Soft, qui a également conçu cette série concurrente. Cependant le studio Sonic Team les a assisté durant la gestation du projet. Le jeu est sorti le 14 novembre 2000 en Amérique du Nord, le 21 décembre au Japon puis le 9 mars 2001 en Europe.', 'https://fr.wikipedia.org/wiki/Sonic_Shuffle'),
  ('Q4392694', 'Time Stalkers, également connu sous le nom Climax Landers au Japon, est jeu vidéo de rôle sorti en 1999 sur Dreamcast. Le jeu apporte des aspects crossover issus de plusieurs jeux de Climax Entertainment.', 'https://fr.wikipedia.org/wiki/Time_Stalkers'),
  ('Q3422891', 'Redline Racer est un jeu vidéo de course de moto orienté arcade développé par Criterion Studios et publié par Ubisoft Entertainment. Il est sorti en 1998 sur PC. Il est aussi sorti sur Dreamcast au Japon sous son nom original, puis en Europe et aux États-Unis sous le nom de Suzuki Alstare Extreme Racing.', 'https://fr.wikipedia.org/wiki/Redline_Racer'),
  ('Q3417772', 'Rainbow Cotton est un jeu vidéo de type shoot them up en 3D développé et édité par Success sur Dreamcast, sorti le 20 janvier 2000 exclusivement au Japon. Ce jeu fait partie de la série Cotton.', 'https://fr.wikipedia.org/wiki/Rainbow_Cotton'),
  ('Q4037078', 'Daytona USA 2001, appelé simplement Daytona USA en Amérique du Nord, est un jeu vidéo de course de NASCAR sorti exclusivement sur Dreamcast le 21 décembre 2000 au Japon et en 2001 dans le reste du monde. Le jeu a été développé par Amusement Vision et Genki et édité par Sega. Il fait partie de la série Daytona USA.', 'https://fr.wikipedia.org/wiki/Daytona_USA_2001'),
  ('Q85787541', 'NHL 2K2 est un jeu vidéo de hockey sur glace développé par Treyarch et édité par Sega. Le jeu sort en 2002 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/NHL_2K2'),
  ('Q16259376', 'Cyber Troopers Virtual-On: Oratorio Tangram est un jeu vidéo de combat développé et édité par Sega, sorti en 1998 sur borne d''arcade, Dreamcast et Xbox Live Arcade.', 'https://fr.wikipedia.org/wiki/Cyber_Troopers_Virtual-On:_Oratorio_Tangram'),
  ('Q2454348', 'Project Justice: Rival Schools 2 est un jeu vidéo de combat développé et édité par Capcom en 2000 sur système d''arcade Naomi. C''est le second jeu de la série Rival Schools et il a été porté sur Dreamcast en fin d''année 2000.', 'https://fr.wikipedia.org/wiki/Project_Justice:_Rival_Schools_2'),
  ('Q609139', 'Shenmue II est un jeu vidéo d''aventure, développé par Sega-AM2 et édité par Sega, sorti sur la console Dreamcast le 6 septembre 2001 au Japon et le 30 novembre 2001 en Europe. Ce jeu fait partie de la série Shenmue et représente la suite directe du premier épisode. Son concepteur est Yū Suzuki, précurseur de nombreux genres dans le monde des jeux vidéo. Avec cette saga, Suzuki réalise une des séries les plus ambitieuses et les plus chères du monde vidéoludique.

Une réédition du jeu est sortie le 28 octobre 2002 en Amérique du Nord et le 21 mars 2003 en Europe sur Xbox, en introduisant de nombreuses nouveautés. Contrairement à l''épisode original sur Dreamcast, celui-ci a la particularité de ne pas être sorti au Japon. À l''origine, une version Dreamcast destinée à l''Amérique du Nord était prévue mais elle a été annulée en raison de l''exclusivité des droits obtenus par Microsoft pour sa Xbox.', 'https://fr.wikipedia.org/wiki/Shenmue_II'),
  ('Q7575468', 'Speed Devils (ou Speed Busters) est un jeu vidéo de course développé par Ubisoft Montréal et édité par Ubisoft, sorti à partir de 1998 sur Windows, Dreamcast et téléphone mobile.

En 2000, Ubisoft a sorti une nouvelle version du jeu ajoutant un mode en ligne, nommée Speed Devils: Online Racing.', 'https://fr.wikipedia.org/wiki/Speed_Devils'),
  ('Q2563067', 'Kiss: Psycho Circus - The Nightmare Child est un jeu vidéo de tir à la première personne édité par Take Two Interactive. Il est d''abord sorti sur PC en août 2000 en France, puis une version Dreamcast a suivi en janvier 2001.

Les personnages que incarnés par le joueur dans le jeu sont les membres du groupe de hard rock américain Kiss.', 'https://fr.wikipedia.org/wiki/Kiss:_Psycho_Circus_-_The_Nightmare_Child'),
  ('Q42731064', 'Industrial Spy: Operation Espionage est un jeu vidéo de type action-RPG développé par le studio HuneX et sorti en 2000.', 'https://fr.wikipedia.org/wiki/Industrial_Spy:_Operation_Espionage'),
  ('Q2722848', 'Toy Commander est un jeu vidéo d''action développé par le studio lyonnais No Cliché et édité par Sega, sorti en octobre 1999 sur Dreamcast. Une version PC est également développée mais jamais commercialisée, et est encore aujourd''hui en possession de l''ancien studio. Il connut peu après une suite sur cette même console, le jeu de course Toy Racer, en 2000.', 'https://fr.wikipedia.org/wiki/Toy_Commander'),
  ('Q654354', 'Shenmue est un jeu vidéo d''aventure en monde ouvert développé par Sega-AM2 pour la version originale et par d3t pour la version HD, produit et réalisé par Yū Suzuki et édité par Sega. Il sort sur Dreamcast en 1999, au Japon, puis en novembre 2000 aux États-Unis et enfin en décembre 2000 en Europe. Il s''agit du premier épisode de la série Shenmue, il couvre le premier chapitre de la série, qui se passe au Japon à Yokosuka. S''auto-caractérisant premier jeu du genre FREE (pour full reactive eyes entertainment), il a incontestablement révolutionné l''industrie vidéoludique avec une dimension de liberté jusqu''alors jamais atteinte et une mise en scène d''un réalisme remarquable.', 'https://fr.wikipedia.org/wiki/Shenmue_(jeu_vid%C3%A9o)'),
  ('Q2713448', 'Power Stone est un jeu vidéo de combat développé et édité par Capcom en 1999 sur système d''arcade Naomi. Il a été porté sur Dreamcast où il a reçu le label Sega All Stars, puis sur PlayStation Portable en 2006.', 'https://fr.wikipedia.org/wiki/Power_Stone'),
  ('Q738740', 'The Nomad Soul est un jeu vidéo d''action-aventure développé par Quantic Dream et édité par Eidos Interactive, sorti en octobre 1999 sur Windows. Un portage sur Dreamcast sort en juin 2000.

Dans un univers futuriste en trois dimensions, le joueur explore son environnement, la ville d''Omikron, placée sous le contrôle d''un ordinateur intelligent et enfermée sous un dôme de verre la protégeant du violent climat extérieur. Officiant au départ sous l''identité d''un policier dont il a investi le corps, le joueur enquête sur des meurtres en série, et peut par la suite transférer son esprit dans trente personnages différents, afin d''avancer dans l''intrigue et découvrir certains aspects surnaturels liés à l''histoire ancienne de la ville. Le jeu alterne les phases d''exploration et les combats à mains nues, en vue à la troisième personne, et les combats armés, en vue subjective.', 'https://fr.wikipedia.org/wiki/The_Nomad_Soul'),
  ('Q726545', 'Quake III Arena est un jeu vidéo de tir à la première personne développé par id Software et publié par Activision sur PC le 2 décembre 1999. Le jeu a également été publié sur Linux, sur Macintosh, sur Dreamcast, sur PlayStation 2 (nommé Quake III Revolution sur cette plateforme) et sur Xbox Live Arcade.

Quake III se déroule dans un univers de science-fiction dans lequel le joueur incarne un combattant participant à un tournoi de combats à mort. Comme Unreal Tournament, il se distingue des jeux de tir classiques en proposant un mode solo centré sur des affrontements contre des bots et en proposant un système de jeu se focalisant sur le multijoueur.', 'https://fr.wikipedia.org/wiki/Quake_III_Arena'),
  ('Q8036168', 'World Series Baseball 2K1 est un jeu vidéo de sport de type baseball sorti exclusivement sur Dreamcast le 17 juillet 2000 en Amérique du Nord, puis le 22 mars 2001 au Japon. Il a été développé par Visual Concepts et édité par Sega sous licence MLB.

Le jeu fait partie de la série World Series Baseball, dont il constitue le premier épisode sur Dreamcast, suivi de World Series Baseball 2K2. Il fait également partie des 17 jeux réédités sous le label Sega All Stars aux États-Unis.', 'https://fr.wikipedia.org/wiki/World_Series_Baseball_2K1'),
  ('Q5227936', 'Zombie Revenge est un jeu vidéo d''arcade et Dreamcast sorti en 1999, de type beat them all. Armés de leurs poings, de leurs pieds et de toutes les armes qu’ils peuvent trouver en cours de route, les joueurs sont chargés de débarrasser une ville inconnue de zombies. Initialement intitulé Blood Bullet: The House of the Dead Side Story, le jeu a été renommé plus tard Zombies Nightmare avant que Sega ne décide de l''appeler Zombie Revenge.

Ce jeu sert également de spin-off à la populaire série de jeux de tir au pistolet House of the Dead de Sega et contient de nombreuses références à sa série parente. Un port du jeu pour la PlayStation 2 devait être publié par Acclaim Entertainment et porté par Acclaim Studios Teesside, mais a finalement été annulé.', 'https://fr.wikipedia.org/wiki/Zombie_Revenge'),
  ('Q2598607', 'Mortal Kombat Gold est un jeu vidéo de combat développé par Eurocom et édité par Midway Home Entertainment, sorti en 1999 sur Dreamcast. Il fait partie de la série Mortal Kombat. Le jeu est une mise à jour de Mortal Kombat 4, et présente donc de nombreuses similitudes avec ce dernier.', 'https://fr.wikipedia.org/wiki/Mortal_Kombat_Gold'),
  ('Q1060715', 'SoulCalibur est un jeu de combat développé par Namco sorti sur arcade en 1998, puis sur Dreamcast en 1999 à la sortie de la console.

La version Dreamcast de SoulCalibur, encore plus impressionnante que la mouture arcade, est l''un des seuls jeux vidéo à avoir reçu la note parfaite sur IGN et sur GameSpot. De plus, il a bénéficié de la note parfaite de la part de Famitsu (40/40), ce qui le classe comme l''un des meilleurs jeux de tous les temps. Certains joueurs voient d''ailleurs en ce jeu celui qui a révélé les capacités de la console de Sega.

En 2008, un remake HD sort sur la Xbox 360.

En 2012, près de 14 ans après sa sortie, Namco sort une adaptation du jeu sur l''iPhone et l''iPad. Celle-ci n''est cependant plus disponible au téléchargement.', 'https://fr.wikipedia.org/wiki/SoulCalibur'),
  ('Q11278022', 'Boku Doraemon est un jeu vidéo de rôle, basé sur le manga Doraemon, développé et édité par Sega sur Dreamcast en 2001, seulement au Japon.', 'https://fr.wikipedia.org/wiki/Boku_Doraemon'),
  ('Q5305268', 'Dragonriders: Chronicles of Pern est un jeu vidéo de type action-RPG et aventure développé par Ubi Studios UK et édité par Ubi Soft, sorti en 2001 sur Windows et Dreamcast.

Il est adapté de la série littéraire La Ballade de Pern d''Anne McCaffrey.', 'https://fr.wikipedia.org/wiki/Dragonriders:_Chronicles_of_Pern'),
  ('Q5250182', 'Deep Fighter est un jeu vidéo de simulation de sous-marin développé par Criterion Games et édité par Ubi Soft. Il est sorti sur Dreamcast et Windows en 2000. Le jeu demande au joueur de combattre des ennemis sous l''eau tout en accomplissant des missions. Le jeu contient des cinématiques mettant en scène des acteurs, dont David Walliams.', 'https://fr.wikipedia.org/wiki/Deep_Fighter'),
  ('Q5418611', 'Evolution 2: Far Off Promise est un jeu vidéo de rôle pour la Dreamcast. C''est la suite d''Evolution: The World of Sacred Device. Il a été développé par Sting et édité par Ubi Soft en Amérique du Nord. Au Japon, il a été édité par ESP, tandis qu''à Taïwan, une version Windows a été éditée par Dysin Interactive Corp. Evolution 2: Far Off Promise est également sorti sur le marché européen en 2001 comme l''un des derniers jeux Dreamcast européens.

Comme le premier jeu Evolution, Evolution 2 est un roguelike. Contrairement au premier, Evolution 2 a des cartes de donjon aléatoires et prédéterminées.

Ce jeu et Evolution: The World of the Sacred Device ont subi un remake pour intégrer le jeu Evolution Worlds sur la GameCube.', 'https://fr.wikipedia.org/wiki/Evolution_2:_Far_Off_Promise'),
  ('Q743803', 'Silver est un jeu vidéo de type action-RPG sur PC, Macintosh et sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Silver_(jeu_vid%C3%A9o)'),
  ('Q826005', 'Evolution: The World of Sacred Device (connu sous le nom de Shinkisekai Evolution au Japon) est un jeu vidéo de rôle pour Dreamcast et Neo Geo Pocket Color. Il a été développé par Sting et édité par Entertainment Software Publishing au Japon et Ubi Soft en Amérique du Nord et en Europe.

Evolution est un jeu d''exploration de donjons qui suit les aventures de Mag Launcher. Mag Launcher et ses compagnons utilisent des Cyframes, une technologie découverte dans des ruines antiques. Ces Cyframes sont recherchés par les aventuriers qui explorent les cavernes pour les trouver.

Le combat dans Evolution n''est pas aléatoire et se produit chaque fois que le personnage touche un ennemi. Le système de combat utilise des graphismes 3D et est au tour par tour, chaque combattant ayant son propre tour.', 'https://fr.wikipedia.org/wiki/Evolution:_The_World_of_Sacred_Device'),
  ('Q2742856', 'Deadly Skies, nommé Airforce Delta au Japon et aux États-Unis, est un simulateur de vol de combat développé et édité par Konami en 1999 sur Dreamcast. Il a été porté sur Game Boy Color en 2000.', 'https://fr.wikipedia.org/wiki/Deadly_Skies_(jeu_vid%C3%A9o,_1999)'),
  ('Q2742896', 'D2 est un jeu vidéo de type action-aventure et survival horror développé et édité par WARP au Japon et Sega en Amérique du Nord. Il est sorti sur Dreamcast au Japon en 1999 et en Amérique du Nord en 2000.

Il est la suite de D, sorti en 1995.', 'https://fr.wikipedia.org/wiki/D2_(jeu_vid%C3%A9o)'),
  ('Q1129656', 'Karous est un jeu vidéo de type shoot ''em up à scrolling vertical développé et édité par Milestone en 2006 sur borne d''arcade et en 2007 sur Dreamcast. Une adaptation sur Wii est sortie le 10 avril 2008 au Japon.', 'https://fr.wikipedia.org/wiki/Karous'),
  ('Q2742854', 'Confidential Mission est un jeu vidéo de tir au pistolet développé par Hitmaker et commercialisé par Sega en 2000 sur borne d''arcade. Le jeu a été converti sur Dreamcast en 2001.', 'https://fr.wikipedia.org/wiki/Confidential_Mission'),
  ('Q2742904', 'Blue Stinger est un jeu vidéo de type survival horror, créé par Climax CEO au Japon et édité par Activision en Amérique du Nord et en Europe, sorti sur Dreamcast en 1999.', 'https://fr.wikipedia.org/wiki/Blue_Stinger'),
  ('Q1070984', 'Sonic Adventure 2 est un jeu vidéo de plates-formes développé par Sonic Team et édité par Sega, sorti initialement sur Dreamcast en juin 2001 pour célébrer les dix ans de la franchise Sonic The Hedgehog.

Un portage amélioré du jeu intitulée Sonic Adventure 2 Battle sort sur GameCube le 20 décembre 2001 au Japon, et le 3 mai 2002 en Europe pour le lancement de la console.

Un portage en haute définition sous le nom de Sonic Adventure 2 HD est sorti en téléchargement sur Xbox 360, PlayStation 3 et Microsoft Windows en octobre 2012.

Sonic Adventure 2 fait suite au jeu Sonic Adventure et marque la première apparition dans la série des personnages de Shadow et Rouge. Il est le dernier jeu Sonic sorti sur Dreamcast et, plus généralement encore, le tout dernier sur une console de Sega (la firme ayant abandonné ensuite la fabrication de consoles pour se consacrer au développement de jeux pour les consoles d''éditeurs tiers). Sorti en fin de vie de la Dreamcast, c''est davantage la version GameCube qui est dans les mémoires. Celle-ci s''est vendue à 2,56 millions d''exemplaires, soit le 8e jeu le plus vendu de la console de Nintendo.', 'https://fr.wikipedia.org/wiki/Sonic_Adventure_2'),
  ('Q1069059', 'Sonic Adventure est un jeu vidéo de plates-formes développé par la Sonic Team et édité par Sega, sorti pour la première fois en 1998 sur Dreamcast, puis réédité sur les réseaux PlayStation Network et Xbox Live en 2010. Il a également fait l''objet d''un portage sur Windows et GameCube en 2003, avec quelques ajouts, sous le nom de Sonic Adventure DX Director''s Cut.

C''est le premier jeu « principal » de la série Sonic the Hedgehog à être entièrement en trois dimensions. Il est d''ailleurs considéré par certains comme le jeu à l''origine de la 3D pour la série, à l''instar de Super Mario 64 pour la série Super Mario ou d''Ocarina of Time pour la série The Legend of Zelda. Il a reçu le label Sega All Stars.', 'https://fr.wikipedia.org/wiki/Sonic_Adventure'),
  ('Q6366032', 'Kao the Kangaroo est un jeu vidéo d''action-aventure développé et édité par Tate Interactive, sorti en 2001 sur Dreamcast et Windows. Il a été adapté par Titus Software sous la forme d''un jeu de plates-formes sur Game Boy Advance.', 'https://fr.wikipedia.org/wiki/Kao_the_Kangaroo'),
  ('Q2836816', 'Alien Front Online est un jeu vidéo d''action sorti en 2001 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Alien_Front_Online'),
  ('Q2850031', 'Animastar est un jeu vidéo de rôle sur Dreamcast, sorti seulement au Japon.', 'https://fr.wikipedia.org/wiki/Animastar'),
  ('Q2861677', 'Armada est un jeu vidéo d''action de science-fiction sorti sur Dreamcast en 1999.', 'https://fr.wikipedia.org/wiki/Armada_(jeu_vid%C3%A9o,_1999)'),
  ('Q2825591', 'AeroWings, connu au Japon sous le nom d''Aero Dancing featuring Blue Impulse, est jeu vidéo de simulateur de vol développé par CRI Middleware, édité par Crave Entertainment et sorti en 1999 sur Dreamcast. Le jeu propose des graphismes et une expérience de vol réaliste qui sont comparables à ceux de Pilotwings 64.

Il a pour suite AeroWings 2: Airstrike.', 'https://fr.wikipedia.org/wiki/AeroWings'),
  ('Q2825592', 'AeroWings 2: Airstrike est un simulateur de vol de combat en 2000 sorti sur Dreamcast. Il s''agit de la suite d''AeroWings.', 'https://fr.wikipedia.org/wiki/AeroWings_2:_Airstrike'),
  ('Q3008580', 'Stupid Invaders est un jeu vidéo d''aventure, développé par Xilam et sorti en 2000 sur Windows et Mac OS, puis porté en 2001 sur Dreamcast par Titanium Studios. Il est basé sur la série animée Les Zinzins de l''espace et son titre est une parodie de Space Invaders.

Il est dédié au créateur de la série, Jean-Yves Raimbaud.', 'https://fr.wikipedia.org/wiki/Stupid_Invaders'),
  ('Q3038681', 'Dragon''s Blood (Draconus: Cult of the Wyrm aux États-Unis) est un jeu vidéo d''action-aventure sorti en juin 2000 sur Dreamcast, développé par Treyarch et édité par Virgin Interactive.', 'https://fr.wikipedia.org/wiki/Dragon%27s_Blood'),
  ('Q893412', 'Border Down est un shoot them up à défilement horizontal développé par G.Rev et édité par Sega. Il n''est sorti qu''au Japon sur Naomi et Dreamcast le 25 Septembre 2003.', 'https://fr.wikipedia.org/wiki/Border_Down'),
  ('Q1050284', 'Resident Evil: Code Veronica, sorti au Japon sous le nom Biohazard: Code Veronica est un jeu vidéo de type survival horror développé par Capcom Production Studio 4 en collaboration avec Nextech, et édité par Capcom. Il est distribué au début de l''année 2000 sur Dreamcast. Le jeu est ensuite porté sur PlayStation 2 en 2001 et Gamecube en 2003 sous le titre Resident Evil: Code Veronica X.

L''histoire se déroule trois mois après les événements de Resident Evil 2 et 3 et met en scène Claire Redfield capturée et isolée sur une île, l''île de Rockford.

Une édition haute définition de Code Veronica X renommée Resident Evil: Code Veronica X HD est distribuée en téléchargement en automne 2011.', 'https://fr.wikipedia.org/wiki/Resident_Evil:_Code_Veronica'),
  ('Q843547', 'Under Defeat est un shoot ''em up sorti sur bornes d''arcade (système Naomi GD-ROM) puis sur Dreamcast en mars 2006, développé et édité par G.Rev. Le jeu est également sorti dans une édition haute définition sur Xbox 360 et PlayStation 3 en février 2012.

Le jeu place le joueur dans la peau de deux pilotes d''hélicoptères, à la manière de Zero Gunner 2, jeu auquel il est souvent comparé.', 'https://fr.wikipedia.org/wiki/Under_Defeat'),
  ('Q1219473', 'GigaWing 2 est un jeu vidéo de type manic shooter développé par Takumi et édité par Capcom sur système d''arcade Naomi en 2000. Le jeu a été converti sur Dreamcast en 2001. Il s''agit du second épisode de la série GigaWing.', 'https://fr.wikipedia.org/wiki/GigaWing_2'),
  ('Q11328527', 'Virtua Athlete 2K, appelé Virtua Athlete 2000 en Amérique du Nord, est un jeu vidéo de sport de type décathlon sorti à partir de juillet 2000 sur Dreamcast. Le jeu a été développé par Hitmaker et édité par Sega, sauf aux États-Unis où il a été commercialisé par Agetec près d''un an après les autres versions.

Il fait partie de la série DecAthlete, dont il constitue le troisième épisode après Winter Heat et est suivi par Virtua Athlete, une version spécifique au système d''arcade Naomi GD-ROM.', 'https://fr.wikipedia.org/wiki/Virtua_Athlete_2K'),
  ('Q933951', 'GigaWing est un jeu vidéo du type shoot ''em up développé par Takumi et édité par Capcom sur CP System II en février 1999. C''est le premier jeu vidéo de la série GigaWing et c''est un des rares shoot ''em up à avoir son propre scénario. Il a été adapté sur console Dreamcast.', 'https://fr.wikipedia.org/wiki/GigaWing_(jeu_vid%C3%A9o)'),
  ('Q3133801', 'Vampire Chronicle for Matching Service est un jeu vidéo de combat développé et édité par Capcom, sorti en 2000 sur Dreamcast, uniquement au Japon. Il a eu le droit à un remake en 2004 sur PlayStation Portable appelé Darkstalkers Chronicle: The Chaos Tower', 'https://fr.wikipedia.org/wiki/Vampire_Chronicle_for_Matching_Service'),
  ('Q3129145', 'Heavy Metal: Geomatrix est un jeu vidéo de combat en arène développé et édité par Capcom en 2001 sur système d''arcade Naomi, puis porté sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Heavy_Metal:_Geomatrix'),
  ('Q1470515', 'Jet Set Radio ou JSR, aussi connu sous le nom de Jet Grind Radio ou JGR en Amérique du Nord, est un jeu vidéo d''action développé par Smilebit et édité par Sega, sorti en 2000 sur Dreamcast. Le jeu met en scène une bande de jeunes, les GG, qui parcourt Tokyo-to — version alternative de Tokyo dont les environnements s''inspirent, entre autres, des quartiers commerçants de Shibuya et Shinjuku — en roller et en dispute les rues à ses rivaux à l''aide de graffitis.

La conception du jeu est menée par Masayoshi Kikuchi, avec Ryuta Ueda à la direction artistique. Le jeu s''inspire de la pop culture japonaise de la fin des années 1990, comme le jeu de rythme PaRappa the Rapper, et des thématiques antisystème du film Fight Club. Le jeu propose un univers musical mêlant électro, hip-hop et rock ainsi que des graphismes en cel-shading, réponse de l''équipe de développement qui souhaitait s''éloigner du style anime ou manga des autres jeux de Sega.', 'https://fr.wikipedia.org/wiki/Jet_Set_Radio'),
  ('Q1982282', 'Gundam Side Story 0079: Rise From the Ashes est un jeu vidéo de action développé et édité par Bandai en août 1999 sur Dreamcast. C''est une adaptation en jeu vidéo de la série basée sur l''anime Mobile Suit Gundam.', 'https://fr.wikipedia.org/wiki/Gundam_Side_Story_0079:_Rise_From_the_Ashes'),
  ('Q3086680', 'Gunbird 2 est un jeu vidéo de type shoot ''em up conçu par Psikyo et édité par Capcom en 1998 sur borne d''arcade (Psikyo SH2). Il a été adapté en 2000 sur Dreamcast et en 2004 sur PlayStation 2.

Le jeu est entièrement dessiné et bourré de petites animations humoristiques.', 'https://fr.wikipedia.org/wiki/Gunbird_2'),
  ('Q2909727', 'Bomberman Online est un jeu vidéo développé par Hudson Soft et édité par Sega. Il s’agit d''un jeu d''action et de réflexion, sorti sur Dreamcast en 2001.', 'https://fr.wikipedia.org/wiki/Bomberman_Online'),
  ('Q2816955', '4 Wheel Thunder est un jeu vidéo de course développé par Kalisto Entertainment et édité par Midway Games sorti sur Dreamcast en mai 2000 aux États-Unis et en juin 2000 en Europe.

Ce jeu est issu de la série de jeux de course Thunder qui comprend également Hydro Thunder et Arctic Thunder.', 'https://fr.wikipedia.org/wiki/4_Wheel_Thunder'),
  ('Q2905268', 'Black/Matrix Advanced est un jeu de rôle tactique développé par Flight-Plan et publié par NEC InterChannel sur Dreamcast et sorti le 30 septembre 1999 au Japon. Ce jeu est une adaptation de Black/Matrix sur Saturn avec des scènes supplémentaires.', 'https://fr.wikipedia.org/wiki/Black/Matrix_Advanced'),
  ('Q2937232', 'Capcom vs. SNK: Millennium Fight 2000 est un jeu de combat en 2D développé par Capcom Production Studio 1 et édité par Capcom sur système d’arcade Naomi en 2000. Il parait sur la console Dreamcast la même année.

Il propose de faire s''affronter les personnages de Capcom et de SNK en solo ou en équipe de deux, trois ou quatre personnages en choisissant le système de combat de chaque équipe parmi deux disponibles.', 'https://fr.wikipedia.org/wiki/Capcom_vs._SNK:_Millennium_Fight_2000'),
  ('Q2957721', 'Charge''n Blast est un jeu vidéo d''action de type run and gun développé par Sims et sorti en 1999 sur borne d''arcade. Il a été adapté sur Dreamcast en 2001.', 'https://fr.wikipedia.org/wiki/Charge%27n_Blast'),
  ('Q2936436', 'Cannon Spike est un jeu vidéo d''action, de type run and gun, développé par Psikyo et édité par Capcom en 2000 sur système d''arcade Naomi. Il a été porté sur Dreamcast à la fin de l''année.', 'https://fr.wikipedia.org/wiki/Cannon_Spike'),
  ('Q1965136', 'NBA 2K1 est un jeu vidéo de basket-ball développé par Visual Concepts et édité par Sega Sports sorti en 2000 sur Dreamcast.

C''est le deuxième épisode de la franchise 2K et est le principal concurrent de NBA Live 2001.', 'https://fr.wikipedia.org/wiki/NBA_2K1'),
  ('Q1752079', 'Virtua Cop 2 est un jeu vidéo de tir au pistolet développé par Sega-AM2 et édité par Sega en 1995 sur borne d''arcade puis porté sur Saturn, Windows et Dreamcast. Il fait partie de la série Virtua Cop.', 'https://fr.wikipedia.org/wiki/Virtua_Cop_2'),
  ('Q3071651', 'Fighting Vipers 2 est un jeu vidéo de combat sorti en 1998 sur arcade (Model 3) puis converti sur Dreamcast. Le jeu a été développé par Sega-AM2 puis édité par Sega.

Il fait suite à Fighting Vipers, sorti en 1995 sur arcade et Saturn.', 'https://fr.wikipedia.org/wiki/Fighting_Vipers_2'),
  ('Q2927719', 'Buggy Heat est un jeu vidéo de course sorti sur Dreamcast en 1999.', 'https://fr.wikipedia.org/wiki/Buggy_Heat'),
  ('Q3109817', 'Godzilla Generations est un jeu vidéo sorti sur Dreamcast en 1998 uniquement au Japon. Le jeu a été développé par General Entertainment et édité par Sega.

Le joueur y incarne Godzilla et le but du jeu est de détruire les plus importantes villes japonaises en résistant aux attaques des militaires. Différentes versions de Godzilla sont à débloquer, il est entre autres possible de jouer avec Mechagodzilla et Zilla.', 'https://fr.wikipedia.org/wiki/Godzilla_Generations'),
  ('Q3120824', 'Gundam Battle Online est un jeu vidéo d''action développé et édité par Bandai en juin 2001 sur Dreamcast. C''est une adaptation en jeu vidéo de la série basée sur l''anime Mobile Suit Gundam.', 'https://fr.wikipedia.org/wiki/Gundam_Battle_Online'),
  ('Q1814896', 'Incoming est un jeu vidéo édité par Rage Software. Il met en scène l''invasion de la Terre par des extraterrestres hostiles.

Le jeu a connu une suite Incoming Forces sortie en 2002.', 'https://fr.wikipedia.org/wiki/Incoming'),
  ('Q3085756', 'Mars Matrix: Hyper Solid Shooting est un jeu vidéo de type shoot ''em up à scrolling vertical développé par Takumi et édité par Capcom en avril 2000 sur CP System II. Il a été porté sur Dreamcast en novembre 2000.', 'https://fr.wikipedia.org/wiki/Mars_Matrix:_Hyper_Solid_Shooting'),
  ('Q2818676', '90 Minutes est un jeu vidéo de football, développé par Smilebit, édité par Sega et sorti sur Dreamcast en 2001. Le jeu est l''un des derniers à être sorti sur la console. Le jeu dispose de trois modes de jeu (Exhibition, World Championship, Domestic League) et trente-deux équipes sont disponibles.', 'https://fr.wikipedia.org/wiki/90_Minutes_(jeu_vid%C3%A9o)'),
  ('Q2744316', 'Dance Dance Revolution: 2ndMix est un jeu vidéo de rythme développé et édité par Konami, sorti en 1999 sur borne d''arcade, Dreamcast et PlayStation.', 'https://fr.wikipedia.org/wiki/Dance_Dance_Revolution:_2nd_Mix'),
  ('Q3062787', 'The Last Blade 2 est un jeu vidéo de combat en 2D développé et édité par SNK en 1998 sur borne d''arcade Neo-Geo MVS et en 1999 sur console Neo-Geo AES et Neo-Geo CD (NGM 243). C''est la suite directe de The Last Blade dont il améliore la jouabilité, les graphismes et ajoute de nouveaux combattants. Le jeu a été porté sur PlayStation 2 et Dreamcast.', 'https://fr.wikipedia.org/wiki/The_Last_Blade_2'),
  ('Q1431340', 'Metropolis Street Racer (abrégé en MSR) est un jeu vidéo de course automobile sorti sur Dreamcast aux graphismes soignés, comprenant plus de 250 circuits ou parcours différents dans les villes de Tokyo, San Francisco et Londres.

Le jeu est long et relativement difficile.

Il devait à la base accompagner la sortie de la Dreamcast mais il ne fut commercialisé que plus d''un an après celle-ci.

Avec le recul, Metropolis Street Racer figure parmi les titres marquants de la Dreamcast. Salué notamment pour sa réalisation technique et son système de Kudos, il est également considéré comme le précurseur de la série Project Gotham Racing, développée par Bizarre Creations sur les consoles Xbox.', 'https://fr.wikipedia.org/wiki/Metropolis_Street_Racer'),
  ('Q7119916', 'POD 2: Multiplayer Online (sorti sous le titre POD: Speedzone en Amérique du Nord) est la suite du jeu de course de 1997, POD, développé par Ubisoft Romania, édité par Ubisoft et disponible pour Dreamcast en 2000.', 'https://fr.wikipedia.org/wiki/POD_2'),
  ('Q1066134', 'Prince of Persia 3D est un jeu vidéo de plates-formes et d''action-aventure développé par Red Orb Entertainment, sorti en septembre 1999 sur Windows. Il est porté sur Dreamcast en novembre 2000 sous le nom Prince of Persia: Arabian Nights (littéralement Le Prince de Perse: Les Nuits d’Arabie).', 'https://fr.wikipedia.org/wiki/Prince_of_Persia_3D'),
  ('Q676814', 'Record of Lodoss War: Advent of Cardice (Record of Lodoss War en Europe et en Amérique du Nord) est un jeu vidéo de type action-RPG développé par Neverland et édité par Swing! Deutschland, édité par Kadokawa Shoten, sorti en 2000 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Record_of_Lodoss_War:_Advent_of_Cardice'),
  ('Q3280422', 'Segagaga est un jeu vidéo de rôle développé par Sega AM3 et édité par Sega, sorti en 2001 sur Dreamcast.', 'https://fr.wikipedia.org/wiki/Segagaga'),
  ('Q2435959', 'Sega Rally 2 est un jeu vidéo de course de rallye développé par Sega AM5 et édité par Sega, sorti en 1998 sur arcade, puis porté en 1999 sur Dreamcast, puis sur PC. C''était un des jeux de lancement de la Dreamcast en Europe.', 'https://fr.wikipedia.org/wiki/Sega_Rally_2'),
  ('Q2467423', 'Street Fighter III: New Generation est un jeu de combat développé et édité par Capcom sur CP System III en février 1997.

Ce titre, la toute première mouture du troisième opus, marque l''arrivée de nombreux changements et le début d''une nouvelle ère pour la franchise Street Fighter. Les graphismes ont été entièrement refaits, en 2D (alors que le premier opus de la série Street Fighter EX, tentative de Capcom de convertir la franchise en 3D polygonale, était sorti un an plus tôt) et dans un style moins « cartoon » que la série Street Fighter Alpha, et l''ensemble des personnages (à l''exception des légendaires Ryu et Ken) est renouvelé. L''animation des personnages est un des éléments les plus réussis du jeu.', 'https://fr.wikipedia.org/wiki/Street_Fighter_III:_New_Generation'),
  ('Q8000721', 'Wild Metal Country est un jeu vidéo d''action développé par DMA Design et édité par Gremlin Interactive, sorti en 1999 sur Windows et Dreamcast.', 'https://fr.wikipedia.org/wiki/Wild_Metal_Country');

update public.game g
set summary = i.summary, summary_source = i.source
from import_summary i
where g.wikidata_id = i.wikidata_id
  and g.summary is null;

drop table import_summary;
