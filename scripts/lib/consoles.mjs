// =====================================================================
// Consoles que les scripts d'import savent traiter, et ce qu'il faut pour
// chacune : identifiant Wikidata, listes Wikipédia, fichiers Redump (disques) ou
// No-Intro (cartouches) et jaquettes libretro. Les scripts prennent l'option
// --console PS2 (sans option : la PlayStation, comme avant).
// =====================================================================

import { readdirSync } from 'node:fs';
import { join } from 'node:path';

export const CONSOLES = {
  PS1: {
    code: 'PS1',
    name: 'PlayStation',
    slug: 'ps1',
    wikidata: 'Q10677',
    // Listes Wikipédia : une colonne de dates par zone (JP, PAL, NA) et la mention P des Platinum
    wikipediaPages: ['List of PlayStation (console) games (A–L)', 'List of PlayStation (console) games (M–Z)'],
    wikipediaFormat: 'dates-by-zone',
    redump: 'Sony - PlayStation',
    thumbnails: 'libretro-thumbnails/Sony_-_PlayStation',
    // Liste des jeux sur Wikipédia en japonais (une page par année : « … (1998年) »)
    jaWikipediaList: 'PlayStationのゲームタイトル一覧',
    // Éléments Wikidata écartés : la compilation « Wacky Races / Bugs Bunny & Taz: Time Busters »
    // (Q51554906), dont les boîtes 2 Games / 2 Jeux sont des versions de Wacky Races reliées aux
    // deux jeux (migrations 20261128103200 et 20261128103300)
    wikidataExclude: ['Q51554906'],
  },
  PS2: {
    code: 'PS2',
    name: 'PlayStation 2',
    slug: 'ps2',
    wikidata: 'Q10680',
    // Listes Wikipédia : la date de première sortie, puis une colonne « sorti oui/non » par zone
    wikipediaPages: ['List of PlayStation 2 games (A–K)', 'List of PlayStation 2 games (L–Z)'],
    wikipediaFormat: 'first-date-and-zones',
    redump: 'Sony - PlayStation 2',
    thumbnails: 'libretro-thumbnails/Sony_-_PlayStation_2',
    jaWikipediaList: 'PlayStation 2のゲームタイトル一覧',
    // Un jeu Wikidata n'est importé que si la liste Wikipédia ou Redump le confirme
    // (Wikidata classe aussi en PS2 des jeux annulés ou sortis seulement en compilation)
    confirmWikidata: true,
  },
  // NES : la Famicom japonaise en est la version japonaise (NTSC-J), comme Wikidata et
  // Wikipédia la rangent (une seule console « Nintendo Entertainment System »)
  NES: {
    code: 'NES',
    name: 'NES',
    slug: 'nes',
    wikidata: 'Q172742',
    // Liste Wikipédia : titre, studio, éditeur, première sortie, puis une date par zone (JP, NA, PAL)
    wikipediaPages: ['List of Nintendo Entertainment System games'],
    wikipediaFormat: 'first-date-then-dates',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    // Cartouches vérifiées : No-Intro (pas de code produit dans ce fichier)
    redump: 'Nintendo - Nintendo Entertainment System',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Nintendo_Entertainment_System',
    jaWikipediaList: 'ファミリーコンピュータのゲームタイトル一覧',
    // Wikidata range aussi sous la NES des jeux annulés, des rééditions et des jeux sans licence
    confirmWikidata: true,
    // Jeux sans licence vendus en magasin (Tengen, Camerica…) : gardés (No-Intro, jaquettes)
    unlicensed: true,
    // Les autres tableaux de la liste : compilations, cartouches de championnat, Konami QTa,
    // Bandai Datach, et les jeux SANS LICENCE vendus en magasin (NES de l'époque, Famicom
    // d'Asie, cartouches sorties après la fin de la console). Pas les jeux jamais sortis.
    extraTables: [
      { id: 'softwarelist', heading: 'Compilations', main: true },
      { id: 'softwarelistchampionship', columns: ['title', 'developers', 'publishers', 'date'], zone: 'NTSC-U' },
      { id: 'konamiqtalist', columns: ['title', 'developers', 'publishers', 'date'], zone: 'NTSC-J' },
      { id: 'datachlist', columns: ['title', 'developers', 'publishers', 'date'], zone: 'NTSC-J' },
      { id: 'unlicensedgames', heading: 'Unlicensed games', columns: ['title', 'publishers', 'date'], zone: 'NTSC-U' },
      { id: 'unlicensedgames', heading: 'Famicom games', columns: ['title', 'date', 'publishers', 'country'], zone: 'NTSC-J' },
      // Après la fin de la console : cartouches NES, ou Famicom pour les éditeurs japonais
      { id: 'unlicensedgamesafter', columns: ['title', 'publishers', 'date'], zone: 'NTSC-U', japanesePublishers: ['Columbus Circle'] },
    ],
  },
  // Super Nintendo : la Super Famicom japonaise en est la version japonaise (NTSC-J), comme
  // pour la NES et la Famicom
  SNES: {
    code: 'SNES',
    name: 'Super Nintendo',
    slug: 'snes',
    wikidata: 'Q183259',
    // Liste Wikipédia : titre, studio, éditeur, puis une date par zone (JP, NA, PAL)
    wikipediaPages: ['List of Super Nintendo Entertainment System games'],
    wikipediaFormat: 'dates-by-zone',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    redump: 'Nintendo - Super Nintendo Entertainment System',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Super_Nintendo_Entertainment_System',
    jaWikipediaList: 'スーパーファミコンのゲームタイトル一覧',
    confirmWikidata: true,
    // Wikidata range aussi sous la Super Nintendo le jeu d'origine d'une série (le jeu SNES a
    // sa propre fiche : Arkanoid: Doh It Again, Pitfall: The Mayan Adventure, Space Invaders:
    // The Original Game), le jeu FDS dont la version SNES est un autre jeu (Shin Onigashima),
    // un article d'anime, et des doublons d'un jeu de la liste (RoboCop 3, Taikō Risshiden)
    // Puis les doublons d'une ligne de la liste écrite sous un titre plus complet (Aretha, Yokozuna
    // Monogatari, The Shinri Game 2, A-Train III Super Version, Crayon Shin-chan, Kyūyaku Megami
    // Tensei, Daibakushō Jinsei Gekijō, Ancient Magic) et un cadeau promotionnel jamais vendu
    wikidataExclude: ['Q91282', 'Q1573878', 'Q220665', 'Q3482155', 'Q131357353', 'Q2589086', 'Q851255',
      'Q4789098', 'Q11543448', 'Q137998907', 'Q4651925', 'Q3002369', 'Q969588', 'Q11437758', 'Q11327733', 'Q107043291'],
    unlicensed: true,
    // Les cartouches de championnat (comme pour la NES) et les jeux sans licence vendus en
    // magasin (deux à l'époque, les autres bien après). Pas les cadeaux promotionnels, ni les
    // logiciels hors jeux, ni les rééditions sur d'autres consoles (Switch…)
    extraTables: [
      { id: 'softwarelistchampionship', columns: ['title', 'developers', 'date'], zone: 'NTSC-U' },
      { id: 'unlicensedgames', columns: ['title', 'developers', 'publishers', 'date', 'regions'], zone: 'NTSC-U' },
    ],
  },
  // Game Boy : la console portable d'origine (les jeux Game Boy Color seront une console à part)
  GB: {
    code: 'GB',
    name: 'Game Boy',
    slug: 'gb',
    wikidata: 'Q186437',
    // Liste Wikipédia : titre, studio, éditeur, puis une date par zone (JP, NA, PAL)
    wikipediaPages: ['List of Game Boy games'],
    wikipediaFormat: 'dates-by-zone',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    redump: 'Nintendo - Game Boy',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Game_Boy',
    jaWikipediaList: 'ゲームボーイのゲームタイトル一覧',
    confirmWikidata: true,
    // Wikidata range aussi sous la Game Boy des jeux d'une autre console (le jeu d'origine d'un
    // portage : MIDI Maze pour Faceball 2000, Prehistorik 2 pour Prehistorik Man ; M.C. Kids pour
    // McDonaldland, qui est Spot), une série (Space Invaders) et des jeux amateurs récents
    // jamais vendus en boîte
    wikidataExclude: ['Q335946', 'Q1093995', 'Q6712166', 'Q220665', 'Q5182325', 'Q376785',
      'Q130723247', 'Q81948431', 'Q130731746', 'Q122041740',
      // Adventure Island (jeu NES : la version Game Boy est le portage du II) ; New Ghostbusters II (NES)
      'Q568489', 'Q8762678'],
    // Lignes de la liste reliées à l'article d'une série ou du jeu d'une autre console : la fiche
    // Wikidata propre à la version Game Boy
    wikipediaQids: {
      'Adventures of Lolo': 'Q2825397', Baseball: 'Q116687747', "Bonk's Adventure": 'Q134868330',
      'Burai Fighter Deluxe': 'Q97653423', 'Choplifter III': 'Q109502583', 'Daffy Duck: The Marvin Missions': 'Q96076258',
      'Ghostbusters II': 'Q123530037', 'Nontan no Issho: Kuru Kuru Puzzle': 'Q104876516',
      'Pokémon Yellow Version: Special Pikachu Edition': 'Q1988120', "Pop'n TwinBee": 'Q2008875', 'Small Soldiers': 'Q95069603',
      "Solomon's Club": 'Q7558528', 'The Addams Family': 'Q7712362', "The Smurfs 3: The Smurfs' Nightmare": 'Q67113842',
      'Tetris Blast': 'Q136784104', 'V-Rally: Championship Edition': 'Q138458319',
      'Downtown Special: Kunio-Kun no Jidaigeki Dayo Zenin Shūgō!': 'Q11265439',
    },
    unlicensed: true,
    // Les compilations vendues en boîte, et les jeux sans licence vendus en magasin, pendant la
    // vie de la console (Sachen…) et bien après (cartouches neuves). Pas les applications
    // (Game Boy Camera…) : ce ne sont pas des jeux. Les tableaux sans licence n'ont pas
    // d'identifiant : repérés par le titre de leur section
    extraTables: [
      { id: 'softwarelist', heading: 'Bundle compilations', main: true },
      { heading: 'Before the discontinuation of the Game Boy', columns: ['title', 'developers', 'publishers', 'date', 'country'], zone: 'NTSC-J' },
      { heading: 'After the discontinuation of the Game Boy', columns: ['title', 'developers', 'publishers', 'date', 'country'], zone: 'NTSC-U' },
    ],
  },
  // Game Boy Color : les jeux en couleur, dont ceux « Dual Mode » (cartouche noire, aussi jouable
  // sur Game Boy). Un jeu sorti aussi sur Game Boy garde une fiche, avec ses versions des deux
  GBC: {
    code: 'GBC',
    name: 'Game Boy Color',
    slug: 'gbc',
    wikidata: 'Q203992',
    // Liste Wikipédia : tableau « list » ; titre, Dual Mode, fonction de la cartouche (colonnes
    // sautées), studio, éditeur, première sortie par région ({{Vgrtbl}}), puis JP, NA, EU cochés
    wikipediaPages: ['List of Game Boy Color games'],
    wikipediaFormat: 'first-date-and-zones',
    tableId: 'list',
    skipColumns: [1, 2],
    presenceColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    redump: 'Nintendo - Game Boy Color',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Game_Boy_Color',
    jaWikipediaList: 'ゲームボーイカラーのゲームタイトル一覧',
    confirmWikidata: true,
    // Wikidata range aussi sous la Game Boy Color des jeux amateurs récents, une réédition de
    // 2024 (Toki Tori: Ultimate Edition) et un jeu Game Boy (V-Rally: Championship Edition)
    wikidataExclude: ['Q130723626', 'Q122041248', 'Q122019588', 'Q122031452', 'Q122068442', 'Q138331623', 'Q138458319'],
    // Lignes de la liste reliées à l'article d'une série ou du jeu d'une autre console : la fiche
    // Wikidata propre à la version Game Boy Color
    wikipediaQids: {
      'Armorines: Project S.W.A.R.M.': 'Q113329759', 'Army Men: Air Combat': 'Q137205117', Asteroids: 'Q51000295',
      Blade: 'Q123945230', 'Bomberman Max: Blue Champion': 'Q2909725', 'Choro Q Hyper GB': 'Q141906113',
      'Daa! Daa! Daa! Totsuzen ★ Card de Battle de Uranai!?': 'Q142199625', "Dragon Warrior Monsters 2: Cobi's Journey": 'Q3038754',
      'Driver: You Are the Wheelman': 'Q83863160', 'Déjà Vu I&II: The Casebooks of Ace Harding': 'Q133824874',
      'ESPN National Hockey Night': 'Q97983355', "Sesame Street: Elmo's ABCs": 'Q96377174', 'Hype: The Time Quest': 'Q101143766',
      'Thomas the Tank Engine & Friends: The Friends of Sodor': 'Q6406209', "Lego Island 2: The Brickster's Revenge": 'Q110253159',
      "MTV Sports: T.J. Lavin's Ultimate BMX": 'Q96583239', 'Mary-Kate & Ashley: Winners Circle': 'Q115857684', 'NASCAR Heat': 'Q99720547',
      'NFL Blitz 2001': 'Q113324389', 'No Fear Downhill Mountain Biking': 'Q98043531', 'Pokémon Gold Version': 'Q25991446',
      'Pokémon Silver Version': 'Q25991443', 'Power Spike Pro Beach Volleyball': 'Q96238334', 'R-Type DX': 'Q110662911',
      'Rayman 2: The Great Escape': 'Q104054000', 'Robopon: Sun Version': 'Q7353296', 'Shadowgate Classic': 'Q109016246',
      'Space Marauder': 'Q7572413', "Tony Hawk's Pro Skater 2": 'Q133760555', 'Tootuff•Titeuf': 'Q3529535', 'WCW Mayhem': 'Q130550035',
      'Xena: Warrior Princess': 'Q113301665',
    },
    unlicensed: true,
    // Les cartouches sorties bien après la fin de la console (Grimace's Birthday…) ; pas les
    // jeux « Nintendo Power » (téléchargés en boutique sur une cartouche réinscriptible)
    extraTables: [
      { heading: 'Aftermarket releases', columns: ['title', 'compatible', 'feature', 'developers', 'publishers', 'date'], zone: 'NTSC-U' },
    ],
  },
  // Game Boy Advance : les cartouches (les jeux Game Boy et Game Boy Color qu'elle lit restent sur
  // leur console)
  GBA: {
    code: 'GBA',
    name: 'Game Boy Advance',
    slug: 'gba',
    wikidata: 'Q188642',
    // Liste Wikipédia : titre, studio, éditeur, dates par région ({{Vgrtbl}}), puis JP, NA,
    // EU/PAL, Australie et Corée cochés. Le tableau des sorties tardives (« Aftermarket ») n'est
    // pas lu, comme pour la Nintendo 64
    wikipediaPages: ['List of Game Boy Advance games'],
    wikipediaFormat: 'first-date-and-zones',
    presenceColumns: ['NTSC-J', 'NTSC-U', 'PAL', 'PAL:AU', 'NTSC-J:KR'],
    redump: 'Nintendo - Game Boy Advance',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Game_Boy_Advance',
    jaWikipediaList: 'ゲームボーイアドバンスのゲームタイトル一覧',
    confirmWikidata: true,
    // Beaucoup de jeux sortis aussi sur PS2, PC… ont dans Wikidata une fiche propre à leur version
    // Game Boy Advance (un autre jeu, adapté à la portable), alors que la liste Wikipédia pointe
    // l'article du jeu principal : la ligne prend la fiche GBA (wikipediaQids), et la fiche du jeu
    // principal n'apporte pas de version GBA vide (wikidataExclude). Écartés aussi : des doublons
    // (AirForce Delta Storm, Goemon 1 & 2, Risk / Battleship / Clue, The Cat in the Hat), le jeu
    // d'arcade ou d'une autre console présent seulement dans une compilation GBA (Adventure Island,
    // Rampage, A Link to the Past), un portage amateur (GBADoom), des sorties tardives (Shantae
    // Advance, Goodboy Galaxy), et les Mega Man Battle Network 3 à 6 et Robopon 2, dont la liste
    // donne chaque version (Blue, White…) sur sa propre ligne.
    wikidataExclude: ['Q14447827', 'Q804851', 'Q2891561', 'Q254851', 'Q96381007', 'Q5755616', 'Q6083460', 'Q290981',
      'Q2132221', 'Q3259252', 'Q56702758', 'Q715292', 'Q7622906', 'Q2736071', 'Q1191215', 'Q3984434', 'Q1442177',
      'Q665785', 'Q2316781', 'Q107138227',
      'Q161188', 'Q270940', 'Q2758716', 'Q2557419', 'Q1416931', 'Q54839',
      'Q6395129', 'Q3433146', 'Q60541527', 'Q568489', 'Q1192318', 'Q128815494', 'Q124473641', 'Q120630311', 'Q122189973',
      'Q3091513', 'Q3091522', 'Q2877093', 'Q3180498', 'Q16259146',
      // Crash Bandicoot Purple et Spyro Orange, vendus chacun dans sa boîte : une seule fiche Wikidata pour les deux
      'Q1052116'],
    wikipediaQids: {
      'Aggressive Inline': 'Q75096657', "Baldur's Gate: Dark Alliance": 'Q116179311', 'Batman Begins': 'Q131107877',
      'Harry Potter and the Order of the Phoenix': 'Q132558051', 'High Heat Major League Baseball 2002': 'Q96624625',
      'High Heat Major League Baseball 2003': 'Q96624382', 'Island Xtreme Stunts': 'Q110253213',
      'Legends of Wrestling II': 'Q77933538', "Lego Island 2: The Brickster's Revenge": 'Q110414453',
      'Looney Tunes: Back in Action': 'Q137884774', 'MLB Slugfest 2004': 'Q97460663',
      'Prince of Persia: The Sands of Time': 'Q99309488', 'Street Racing Syndicate': 'Q105485223', Stuntman: 'Q142172924',
      'Tales of Phantasia': 'Q9081588', 'Terminator 3: Rise of the Machines': 'Q124718847',
      "Tom Clancy's Rainbow Six: Rogue Spear": 'Q135442715', 'Tomb Raider: Legend': 'Q62396186',
      'The Urbz: Sims in the City': 'Q65173091',
      '007: Nightfire': 'Q117358171', "Disney's Atlantis: The Lost Empire": 'Q116316251',
      'Barbie Software - Horse Adventures: Blue Ribbon Race': 'Q4859668', 'Bubble Bobble Old & New': 'Q63125241',
      'Cardcaptor Sakura: Sakura Card-hen - Sakura Card to Tomodachi': 'Q91615369', "Disney's Chicken Little": 'Q11680710',
      'Donkey Kong Country 2': 'Q1072051', 'Driver 2 Advance': 'Q132129060',
      'Final Fantasy IV Advance': 'Q911226', 'Final Fantasy V Advance': 'Q900305', 'Final Fantasy VI Advance': 'Q535940',
      "Disney Presents Home on the Range Disney's Home on the Range": 'Q121008778',
      "Disney's Kim Possible 2: Drakken's Demise": 'Q106620396', "Disney's Kim Possible 3: Team Possible": 'Q106620251',
      'Kong: The 8th Wonder of the World': 'Q3815419', 'Max Payne': 'Q104916619', 'Rayman 3': 'Q116296793',
      'Rugrats Go Wild': 'Q134442843', 'Famicom Mini: Famicom Mukashi Banashi - Shin Onigashima Zenkouhen': 'Q3482155',
      'Star Wars Episode I: Jedi Power Battles': 'Q133316522', 'Super Chinese 1+2 Advance': 'Q7642255',
      "Teen Titans 2: The Brotherhood's Revenge": 'Q28499085', "Disney's The Little Mermaid: Magic in Two Kingdoms": 'Q4051158',
      "Disney's Treasure Planet": 'Q3211722', 'World Advance Soccer: Road to Win': 'Q116205183',
      'CT Special Forces 3: Bioterror': 'Q2932062', 'Pawa Poke Dash': 'Q24960476', 'Titeuf: Ze Gag Machine': 'Q16680274',
      // La ligne « Scrabble » de la liste pointe l'article de Scramble (Konami) : pas d'élément
      Scrabble: null,
    },
  },
  // Mega Drive (Genesis en Amérique du Nord) : les cartouches ; le Mega-CD et la 32X seront des
  // consoles à part
  MD: {
    code: 'MD',
    name: 'Mega Drive',
    slug: 'md',
    wikidata: 'Q10676',
    // Liste Wikipédia : titre, studio, éditeur, puis une date par zone (JP, NA, PAL) et une colonne
    // « Other » (Brésil, Corée, Taïwan : seulement les dates qui portent leur pays)
    wikipediaPages: ['List of Sega Genesis games'],
    wikipediaFormat: 'dates-by-zone',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL', 'other'],
    redump: 'Sega - Mega Drive - Genesis',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Sega_-_Mega_Drive_-_Genesis',
    jaWikipediaList: 'メガドライブのゲームタイトル一覧',
    confirmWikidata: true,
    // Wikidata range aussi sous la Mega Drive :
    // - des jeux du Sega Game Toshokan et du Game no Kanzume (téléchargés par modem, ou réunis sur
    //   un CD du Mega-CD : jamais vendus en cartouche) ;
    // - des jeux amateurs récents, des cartouches pirates (Super Mario World de Taïwan…) et un jeu
    //   d'une autre console (Bubble Bath Babes, NES) ;
    // - le jeu d'origine d'un portage dont la version Mega Drive a sa fiche (ESWAT, Slap Fight MD,
    //   Dino Dini's Soccer, Speedball 2 de 1990, Taikō Risshiden, RoboCop 3, Syd of Valis, le
    //   football de Kunio-kun) ou un doublon d'une ligne de la liste (David Robinson's Supreme
    //   Court, Chi Chi's Pro Challenge Golf, Turma da Mônica = Wonder Boy in Monster World au
    //   Brésil, Elitserien 95 et 96 = NHL 95 et 96 en Suède, versions nationales à venir) ;
    // - Street Fighter II: Champion Edition, que la Mega Drive a sous un autre titre (sa fiche porte
    //   à tort le titre d'une cartouche pirate NES), et le Batman de la NES
    wikidataExclude: [
      'Q2808850', 'Q3197502', 'Q3303889', 'Q2061507', 'Q3411241', 'Q3411244', 'Q3411242', 'Q3411245', 'Q3144099',
      'Q3437247', 'Q3431701', 'Q3304194', 'Q3360323', 'Q3411063', 'Q3471623',
      'Q141539797', 'Q135058151', 'Q62274153', 'Q9080572', 'Q106443445', 'Q30279438', 'Q3276866',
      'Q1099141', 'Q664882', 'Q3772682', 'Q1883369', 'Q851255', 'Q2589086', 'Q986330', 'Q1145485',
      'Q107819645', 'Q48704767', 'Q10385614', 'Q10481599', 'Q10481598',
      'Q5575485',
      // Batman: Return of the Joker (NES ; la Mega Drive a Batman: Revenge of the Joker) ; Canon, en double
      'Q555897', 'Q122307140',
    ],
    // Lignes de la liste reliées à l'article d'une série, d'un autre jeu ou d'une autre console
    // (ou sans lien) : la fiche Wikidata propre à la version Mega Drive
    wikipediaQids: {
      'Aah! Harimanada': 'Q65925226', 'Action 52': 'Q139888877', 'Batman: Revenge of the Joker': 'Q56220569',
      "Beauty and the Beast: Belle's Quest": 'Q9293417', 'Beauty and the Beast: Roar of the Beast': 'Q2893330',
      'Caesars Palace': 'Q649422', 'Canon: Legend of the New Gods': 'Q3068365', 'Chiki Chiki Boys': 'Q3087268',
      'Darwin 4081': 'Q3016622', 'Davis Cup World Tour': 'Q10264467', 'Double Dragon 3: The Arcade Game': 'Q1937488',
      'F1: World Championship Edition': 'Q2917766', 'Lotus II: R.E.C.S.': 'Q3837535',
      'NBA Jam Tournament Edition': 'Q2248339', 'Nekketsu Kōkō Dojjibōru Bu: Mega Doraibu Sakkā-hen': 'Q3337873',
      'Nobunaga no Yabō: Bushō Fūunroku': 'Q963231', 'Nobunaga no Yabō: Haōden': 'Q3342577', 'Raiden Trad': 'Q1290054',
      'Sonic Compilation': 'Q7514182', 'Super Smash TV': 'Q97650059', 'Super Street Fighter II': 'Q2913706',
      'T2: The Arcade Game': 'Q3511972', 'Triple Play 96': 'Q3539500', 'Triple Play: Gold Edition': 'Q121009189',
      Ultraman: 'Q3018106',
    },
    unlicensed: true,
    // Les jeux sans licence vendus en magasin (Taïwan, Amérique du Nord…) : même colonnes que la
    // liste principale, tableau sans identifiant repéré par le titre de sa section. Les
    // compilations vendues en boîte : la région suit chaque titre (sinon l'Europe, sauf le 6-Pak)
    extraTables: [
      { heading: 'Unlicensed games', main: true },
      { heading: 'Compilations', columns: ['title', 'developers', 'publishers', 'date'], zone: 'PAL', titleZones: true, zoneByTitle: { '6-Pak': 'NTSC-U' } },
    ],
  },
  // Nintendo 64 : les cartouches (le 64DD japonais, à disquettes, n'est pas compté ici)
  N64: {
    code: 'N64',
    name: 'Nintendo 64',
    slug: 'n64',
    wikidata: 'Q184839',
    // Liste Wikipédia : titre, studio, éditeur, première sortie, puis une date par zone (JP, NA,
    // PAL). Le tableau des sorties tardives (« Aftermarket ») n'est pas lu : presque tout y est
    // encore annoncé (« TBA », années à venir)
    wikipediaPages: ['List of Nintendo 64 games'],
    wikipediaFormat: 'first-date-then-dates',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    redump: 'Nintendo - Nintendo 64',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Nintendo_64',
    jaWikipediaList: 'NINTENDO64のゲームタイトル一覧',
    confirmWikidata: true,
    // Wikidata range aussi sous la Nintendo 64 un jeu PlayStation dont la version N64 a sa fiche
    // (The Bombing Islands → Charlie Blast's Territory), le Super Bowling de la Super Nintendo (celui
    // de la N64 a sa fiche) et 40 Winks, sorti seulement en 2019 (les sorties tardives ne sont pas
    // importées)
    wikidataExclude: ['Q7719077', 'Q7642219', 'Q2699066'],
    // Lignes de la liste sans lien vers leur jeu, écrites sous un autre titre, ou reliées à l'article
    // du jeu Super Nintendo (Super Bowling) : la fiche Wikidata du jeu (Duke Nukem 64, Quake 64, Hexen et StarCraft 64 sont les versions N64 des jeux PC)
    wikipediaQids: {
      "Charlie Blast's Territory": 'Q2960825', 'Dōbutsu no Mori': 'Q7049508', 'Duke Nukem 64': 'Q728061', Hexen: 'Q1423930',
      'Itoi Shigesato no Bass Tsuri No. 1 Kettehan!': 'Q3155973', 'Quake 64': 'Q217423', 'StarCraft 64': 'Q165929',
      'Zool: Majū Tsukai Densetsu': 'Q3576039', 'Super Bowling': 'Q3504117',
    },
  },
  // GameCube : les mini-DVD (8 cm). Beaucoup de jeux sont sortis aussi sur PlayStation 2, Xbox ou
  // PC : même élément Wikidata, donc une seule fiche, avec ses versions des différentes consoles
  GC: {
    code: 'GC',
    name: 'GameCube',
    slug: 'gc',
    wikidata: 'Q182172',
    // Liste Wikipédia : titre, studio(s) (parfois en {{hlist}}), éditeur(s), première sortie,
    // puis une date par zone (Japon, Amérique du Nord, PAL). Le tableau des disques bonus et de
    // démonstration (offerts, jamais vendus seuls) n'est pas lu
    wikipediaPages: ['List of GameCube games'],
    wikipediaFormat: 'first-date-then-dates',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    redump: 'Nintendo - GameCube',
    thumbnails: 'libretro-thumbnails/Nintendo_-_GameCube',
    jaWikipediaList: 'ニンテンドーゲームキューブのゲームタイトル一覧',
    confirmWikidata: true,
    // Wikidata a parfois deux éléments pour un jeu multiplateforme : l'œuvre (que la liste
    // Wikipédia pointe, et que la fiche PS2 porte déjà) et sa version GameCube. La version GameCube
    // n'apporte pas de seconde fiche : Ratatouille et Les Sims 2 : Animaux et Cie rejoignent leur
    // fiche PS2. Écartés aussi : Duel Masters, dont l'élément mêle le jeu PS2 d'Atari (2004) et
    // le Nettō! Battle Arena japonais de la GameCube (deux jeux différents), et Xeno Crisis, sorti
    // en 2019 (les sorties tardives ne sont pas importées)
    wikidataExclude: ['Q137917087', 'Q18281074', 'Q5312167', 'Q104586761'],
    // Lignes de la liste reliées à l'article d'une série, d'un autre jeu, à une section, ou sans
    // lien, et lignes écrites sous un autre titre que l'élément Wikidata (transcription du
    // japonais, titre américain) : l'élément propre au jeu GameCube. Les Sims : la version des
    // consoles (Edge of Reality), pas celle du PC ; Shrek Extra Large : pas le Shrek de la Xbox ;
    // Rainbow Six 3 : la fiche PS2 (même élément) ; Bust-a-Move 3000 : le portage de Super Puzzle
    // Bobble, déjà sur PS2 ; Army Men: Air Combat – The Elite Missions et Smuggler's Run: Warzones,
    // portages renommés d'Air Attack 2 et de Smuggler's Run 2 (dont la liste pointe l'article) :
    // leur élément GameCube, une fiche à part
    wikipediaQids: {
      'Army Men: Air Combat - The Elite Missions': 'Q56702757', "Smuggler's Run: Warzones": 'Q3487074',
      'Backyard Sports: Baseball 2007': 'Q4839862', 'Bokujou Monogatari: Shiawase no Uta': 'Q142153226',
      'Bust-a-Move 3000': 'Q5233501', 'Densetsu no Quiz Ou Ketteisen': 'Q7746833',
      'Derby Tsuku 3: Derby Uma o Tsukurou!': 'Q56702587', 'Dōbutsu no Mori e+': 'Q7050239',
      'From TV Animation – One Piece: Treasure Battle!': 'Q3882548',
      'Generation of Chaos Exceed: Yami no Miko Rose': 'Q5532598', 'Gurando Batoru! 3': 'Q3882539',
      'Hudson Selection Vol. 1: Lode Runner': 'Q56703189', 'Hudson Selection Vol. 3: PC Genjin': 'Q56703187',
      'Hudson Selection Vol. 4: Takahashi Meijin no Bōken Jima': 'Q56703001',
      'Jikkyō Powerful Pro Yakyū 10 Chou Ketteiban': 'Q142153283', 'Jikkyō Powerful Pro Yakyū 11 Chou Ketteiban': 'Q142153285',
      'Momotarō Dentetsu 11: Black Bombee Shutsugen! No Maki': 'Q11537006',
      'Momotarō Dentetsu 12: Nishinihon Hen mo ari Masse!': 'Q6897472',
      'Pokémon Box: Ruby and Sapphire': 'Q2975912', 'Rupan Sansei: Umi ni Kieta Hihou': 'Q3942806',
      'Shrek: Extra Large': 'Q3959802', 'Skies of Arcadia Legends': 'Q2292272', 'Super Robot Taisen GC': 'Q7642696',
      'The Baseball 2003: Battle Ballpark Sengen Perfect Play Pro Yakyū': 'Q3023158', 'The Sims': 'Q10695807',
      "Tom Clancy's Rainbow Six 3": 'Q1441478', 'Virtua Striker 2002': 'Q56696393',
    },
  },
  // Dreamcast : jeux sur GD-ROM. Un jeu sorti aussi sur PS1, PS2, GameCube… garde une seule
  // fiche, avec ses versions des différentes consoles.
  DC: {
    code: 'DC',
    name: 'Dreamcast',
    slug: 'dc',
    wikidata: 'Q184198',
    // Liste Wikipédia : titre, studio(s), éditeur(s), première sortie, puis une date par zone
    // (Japon, Amérique du Nord, PAL), comme la GameCube. Les logiciels qui ne sont pas des jeux
    // (navigateurs, disques utilitaires) et les jeux sans licence (presque tous sortis bien
    // après la console) ne sont pas lus
    wikipediaPages: ['List of Dreamcast games'],
    wikipediaFormat: 'first-date-then-dates',
    dateColumns: ['NTSC-J', 'NTSC-U', 'PAL'],
    redump: 'Sega - Dreamcast',
    thumbnails: 'libretro-thumbnails/Sega_-_Dreamcast',
    jaWikipediaList: 'ドリームキャストのゲームタイトル一覧',
    confirmWikidata: true,
    // Jeux amateurs sortis des années après la console (2003 à 2015), comme pour la GameCube :
    // Feet of Fury, Last Hope et Last Hope: Pink Bullets, Wind and Water, Irides, DUX, Rush Rush
    // Rally Racing, Gunlord, NEO XYX, Sturmwind, Ghost Blade, Pier Solar, et le portage amateur de
    // Flashback. Écartés aussi : Wacky Races (élément du jeu PS1 et Game Boy Color, que Wikidata dit
    // aussi sur Dreamcast : la version Dreamcast, « Starring Dastardly and Muttley », a son propre
    // élément), The Next Tetris: On-line Edition et Demolition Racer: No Exit (la liste les rattache
    // déjà à la fiche du jeu PS1 : les éléments propres à la Dreamcast feraient un doublon)
    wikidataExclude: [
      'Q1401063', 'Q1806713', 'Q16653227', 'Q8023961', 'Q10303595', 'Q5206331', 'Q7380734', 'Q3120801',
      'Q6953827', 'Q7629122', 'Q16267577', 'Q3063006', 'Q1001925', 'Q7958822', 'Q116457176', 'Q5256172',
    ],
    // Jeux japonais écrits sous un autre titre dans la liste que dans Wikidata (traduction
    // anglaise, autre transcription) : leur élément, pour une seule fiche
    wikipediaQids: {
      'Cyber Team in Akihabara: PataPies!': 'Q136689344',
      'Card of Destiny: Hikari to Yami no Tougoumono': 'Q136683598',
      'Advanced Daisenryaku: Europe no Arashi - Doitsu Dengeki Sakusen': 'Q136554385',
    },
  },
  // Saturn : jeux sur CD-ROM. Un jeu sorti aussi sur PS1, PS2, Dreamcast… garde une seule fiche,
  // avec ses versions des différentes consoles.
  SAT: {
    code: 'SAT',
    name: 'Saturn',
    slug: 'sat',
    wikidata: 'Q200912',
    // Liste Wikipédia : titre, studio(s), éditeur(s), puis une date par zone, dans l'ordre Amérique
    // du Nord, PAL, Japon (pas de colonne « première sortie »). Le tableau des logiciels qui ne
    // sont pas des jeux et des compilations (portraits, karaoké, disques d'option, packs de deux
    // jeux déjà vendus seuls) n'est pas lu
    wikipediaPages: ['List of Sega Saturn games'],
    wikipediaFormat: 'dates-by-zone',
    dateColumns: ['NTSC-U', 'PAL', 'NTSC-J'],
    redump: 'Sega - Saturn',
    thumbnails: 'libretro-thumbnails/Sega_-_Saturn',
    jaWikipediaList: 'セガサターンのゲームタイトル一覧',
    confirmWikidata: true,
    // Écartés : les logiciels que la liste range hors des jeux (Aqua World, Lupin the 3rd:
    // Chronicles et The Master File), le coffret The Blue Destiny (ses trois épisodes sont des
    // lignes de la liste), la série Greatest Nine (chaque année est une ligne) et Capcom
    // Generations, le coffret européen PS1 (la Saturn a les cinq volumes japonais, un par ligne)
    wikidataExclude: ['Q132174174', 'Q3840839', 'Q3840842', 'Q1404859', 'Q11451733', 'Q2937218',
      // Doublons d'un élément que la liste désigne (Gundam Gaiden II et III), et les jeux PC ou PS1
      // dont la version Saturn a son propre élément (Warcraft II, NBA Fastbreak '98)
      'Q3317613', 'Q3317611', 'Q741716', 'Q16955377'],
    // Lignes de la liste reliées à une section, à la série, à l'article du jeu PS1 dont la
    // version Saturn est un autre jeu (Toshinden URA ≠ Toshinden 2, Zero Divide: The Final
    // Conflict ≠ Zero Divide, NBA Action 98 ≠ NBA Fastbreak '98, Bubble Bobble featuring Rainbow
    // Islands ≠ Rainbow Islands, Actua Soccer Club Edition ≠ Actua Soccer), ou écrites sous un
    // autre titre (transcription du japonais, titre américain) : l'élément propre au jeu
    wikipediaQids: {
      '3x3 Eyes: Kyūsei Kōshu S': 'Q2382341', 'Actua Soccer Club Edition': 'Q55316913',
      'Angel Graffiti S: Anata e no Profile': 'Q113667327', 'Asuka 120% Limited: Burning Fest. Limited': 'Q136614015',
      'Battle Arena Toshinden URA': 'Q2119699', 'Battle Athletes: Daiundoukai': 'Q141452580',
      'Big Thanks Super Keirin: Dream With Keirin 50 Years': 'Q4906527',
      'Bishōjo Hanafuda Kikō Michinoku Hitō Koi Monogatari Special': 'Q11609027',
      'Bubble Bobble featuring Rainbow Islands': 'Q109383378',
      'Capcom Generation: Dai 2 Shū - Makai to Kishi': 'Q2575360', 'Capcom Generation: Dai 5 Shū - Kakutôka-tati': 'Q6134505',
      Casper: 'Q5049075', 'Chibi Maruko-Chan no Taisen Pazuru Dama': 'Q142309970', 'Christmas Nights': 'Q2966017',
      'Cross Romance: Ai to Mahjong to Hanafuda to': 'Q10846828',
      'Cross Tantei Monogatari: Motsureta Nanatsu no Labyrinth': 'Q11299792',
      "Daibouken: St. Elmo's no Kiseki": 'Q11432584', 'Dark Legend': 'Q7112147', 'Digital Ange: Dennō Tenshi SS': 'Q11660574',
      'Doraemon: Nobita to Fukkatsu no Hoshi': 'Q11322843', 'Dragon Force II: Kamisarishi Daichi ni': 'Q3038734',
      Fantastep: 'Q120335945', 'Gekka no Kishi: Ouryuusen': 'Q130268072',
      'Ginga Ojōsama Densetsu Yuna 3 Lightning Angel': 'Q116870693', 'Godzilla Rettoushinkan': 'Q11303564',
      GranDread: 'Q11300357', 'Gussun Oyoyo-S': 'Q107358917', 'Himitsu Sentai Metamor V': 'Q11276567', 'Hissatsu!': 'Q11490652',
      'Kidō Senkan Nadesico: The Blank of 3 Years': 'Q3859716', 'Kidō Senshi Gundam': 'Q3317621',
      'Kidō Senshi Gundam Gaiden I: Senritsu no Blue': 'Q3317614', 'Kidō Senshi Gundam Gaiden II: Ao wo Uketsugu Mono': 'Q65073749',
      'Kidō Senshi Gundam Gaiden III: Sabakareshi Mono': 'Q65080261', 'Kidō Senshi Gundam: Gihren no Yabō': 'Q3196417',
      'Kidō Senshi Z Gundam: Kouhen Sora wo Kakeru': 'Q3196440', 'Kidō Senshi Z Gundam: Zenpen Zeta no Kodou': 'Q3196438',
      'Koden Koureijutsu Hyaku Monogatari: Hontoni Atta Kowai Hanashi': 'Q11410927', Kyuutenkai: 'Q93124564',
      'Lunar 2: Eternal Blue': 'Q1992025', 'Lupin the 3rd: Pyramid no Kenja': 'Q3942798',
      'Marie no Atelier Ver. 1.3: Salburg no Renkinjutsushi': 'Q19315928', 'Mizuki Sigeru no Yôkai Zukan Sôsyûhen': 'Q11548747',
      'Momotarou Douchuuki': 'Q11537000', 'Mujintō Monogatari R: Futari no Love Love Island': 'Q131674613',
      'NBA Action 98': 'Q57171071', 'Ninja Jajamaru-kun: Onigiri Ninpouchou Gold': 'Q17213967',
      'Nippon Daihyô Team no Kantoku ni Narô! Sekaihatu Soccer RPG': 'Q11507207', 'Ojousama Tokkyuu': 'Q11263056',
      'Paneltia Story: Karen no Daibouken': 'Q86732298', 'Pia Carrot e Yôkoso!!': 'Q11239568', 'Pia Carrot e Yôkoso!! 2': 'Q11239571',
      'Prisoner of Ice: Jashin Kourin': 'Q385812', 'Roommate: Ryōko Inoue': 'Q131631710',
      'Sega Ages I Love Mickey Mouse: Fushigi no Oshiro Daibouken/I Love Donald Duck: Guruzia Ou no Hihou': 'Q16267147',
      'Sega Saturn de Hakken': 'Q28692865', 'Senkutsu Katsuryuu Taisen Chaos Seed': 'Q11378191',
      'Shin Kaitei Gunkan: Koutetsu no Kodoku': 'Q141509053', 'Shining Force III': 'Q90019396',
      'Shining Force III Scenario 2: Nerewareta Miko': 'Q89322040', 'Shining Force III Scenario 3: Hyouheki no Jashinguu': 'Q89322146',
      'Shinseiki Evangerion': 'Q6040838', 'Shinseiki Evangerion: 2nd Impression': 'Q11501098',
      'Shinseiki Evangerion: Dejitaru Kaado Raiburari': 'Q11501107', 'Shinseiki Evangerion: Eva to Yukaina Nakama-tachi': 'Q11501102',
      'Super Robot Taisen F': 'Q13400056', 'Tanjou S: Debut': 'Q11631483', 'Thunder Storm & Road Blaster': 'Q108002033',
      'Tokimeki Memorial Drama Series Vol. 1: Nijiiro no Seishun': 'Q88476433',
      'Tokimeki Memorial Drama Series Vol. 2: Irodori no Love Song': 'Q88476664',
      'Tokimeki Memorial Drama Series Vol. 3: Tabidachi no Uta': 'Q88476873',
      'Vampire Savior: The Lord of Vampire': 'Q3554366', 'Virtua Call S': 'Q11328529', 'Virtual Kyoutei': 'Q11328542',
      'VR Virtua Racing': 'Q94946848', 'Warcraft II: The Dark Saga': 'Q2742840', 'Yumimi Mix Remix': 'Q3573219',
      'Yuukyuu Gensoukyoku': 'Q11492489', 'Zero Divide: The Final Conflict': 'Q57019625',
      'Zork I: The Great Underground Empire': 'Q2192105',
    },
  },
  // Famicom Disk System (Japon) : jeux sur disquette. Un jeu sorti aussi en cartouche garde une
  // seule fiche (même identifiant Wikidata), avec ses versions NES et FDS.
  FDS: {
    code: 'FDS',
    name: 'Famicom Disk System',
    slug: 'fds',
    wikidata: 'Q135321',
    // Sortie au Japon seulement : un jeu sans lieu de sortie connu y est rangé
    onlyZone: 'NTSC-J',
    // Liste Wikipédia : titre, studio, éditeur, date de sortie (Japon), notes ; puis les jeux
    // sans licence. Pas de tableau « par zone » : tout passe par les tableaux décrits ici.
    wikipediaPages: ['List of Famicom Disk System games'],
    wikipediaFormat: 'tables',
    redump: 'Nintendo - Family Computer Disk System',
    datFolder: 'no-intro',
    thumbnails: 'libretro-thumbnails/Nintendo_-_Family_Computer_Disk_System',
    confirmWikidata: true,
    unlicensed: true,
    extraTables: [
      { id: 'softwarelist', columns: ['title', 'developers', 'publishers', 'date', 'notes'], zone: 'NTSC-J' },
      { id: 'softwarelistunlicensed', columns: ['title', 'publishers', 'date'], zone: 'NTSC-J' },
    ],
  },
};

// Fichier Redump (disques) ou No-Intro (cartouches) d'une console (libretro-database) :
// noms des disques ou cartouches vérifiés
export const redumpDatUrl = (console_) =>
  `https://raw.githubusercontent.com/libretro/libretro-database/master/metadat/${console_.datFolder ?? 'redump'}/${encodeURIComponent(console_.redump)}.dat`;

// --console PS2 (ou --console=PS2) ; sans option, la PlayStation
export function consoleFromArgs(argv = process.argv) {
  const i = argv.findIndex((a) => a === '--console' || a.startsWith('--console='));
  const code = i < 0 ? 'PS1' : argv[i].includes('=') ? argv[i].split('=')[1] : argv[i + 1];
  const console_ = CONSOLES[String(code ?? '').toUpperCase()];
  if (!console_) throw new Error(`Console inconnue : ${code} (possibles : ${Object.keys(CONSOLES).join(', ')})`);
  return console_;
}

// Horodatage d'une nouvelle migration : juste après la plus récente du dossier, pour que
// les migrations écrites à la main ensuite restent dans l'ordre (db push refuse une
// migration plus ancienne que la dernière envoyée)
export function nextMigrationStamp(root) {
  const latest = readdirSync(join(root, 'supabase', 'migrations')).map((n) => n.slice(0, 14)).filter((n) => /^\d{14}$/.test(n)).sort().at(-1);
  return String(BigInt(latest) + 100n);
}
