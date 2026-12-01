-- =====================================================================
-- Carte Mémoire · Genres de jeux japonais (Dreamcast) depuis Wikipédia en japonais
-- Fichier GÉNÉRÉ par scripts/import-genres-ja.mjs --console DC le 2026-12-01.
-- Source : encadrés des articles (trouvés par Wikidata, ou par la liste
-- « ドリームキャストのゲームタイトル一覧 ») et remarques de cette liste ; Wikipédia
-- en japonais, CC BY-SA. Liste relue avant écriture.
--
-- 82 jeux sans genre. Garde-fous : le titre doit être identique, le jeu
-- toujours sans genre, et non revu par un modérateur.
-- =====================================================================

create temporary table ja_genre (
  game_id   bigint not null,
  title     text not null,
  genre_qid text not null
);

insert into ja_genre (game_id, title, genre_qid) values
  (18179, 'Real Sound: Kaze no Regret', 'Q23916'),
  (18389, 'Sentimental Graffiti 2', 'Q14411698'),
  (18420, 'Advanced Daisenryaku: Sturm Über Europa - Der Deutsche Blitzkrieg', 'Q1610017'),
  (18430, 'Atsumare! Guru Guru Onsen', 'Q19272838'),
  (18436, 'Fire Pro Wrestling D', 'Q105221690'),
  (18440, 'Candy Stripe: Minarai Tenshi', 'Q14411698'),
  (18449, 'Capcom vs. SNK: Millennium Fight 2000 Pro', 'Q846224'),
  (18453, 'Cannon Spike', 'Q1044478'),
  (18453, 'Cannon Spike', 'Q270948'),
  (18472, 'Advanced Daisenryaku 2001', 'Q1610017'),
  (18477, 'Atsumare! GuruGuru Onsen BB', 'Q19272838'),
  (18483, 'Bomber Hehhe!', 'Q1610017'),
  (18484, 'Canaria: Kono Omoi o Uta ni Nosete', 'Q23916'),
  (18485, 'Canvas: Sepia Iro no Motif', 'Q14411698'),
  (18490, 'Dance Dance Revolution 2ndMix', 'Q584105'),
  (18491, 'Dance Dance Revolution Club Version Dreamcast Edition', 'Q584105'),
  (18492, 'Dancing Blade: Katte ni Momotenshi! Kanzenban', 'Q23916'),
  (18493, 'Dancing Blade Katte ni Momotenshi II: Tears of Eden Kanzenban', 'Q23916'),
  (18494, 'Death Crimson 2: Meranito no Saidan', 'Q1044478'),
  (18495, 'De La Jet Set Radio', 'Q270948'),
  (18500, 'Di Gi Charat Fantasy', 'Q23916'),
  (18501, 'Digital Keiba Shinbun: My Trackman', 'Q1610017'),
  (18503, 'Doki Doki Idol Star Seeker Remix', 'Q54767'),
  (18504, 'Dousoukai 2 Again & Refrain', 'Q14411698'),
  (18506, 'El Dorado Gate Volume 1', 'Q744038'),
  (18507, 'El Dorado Gate Volume 2', 'Q744038'),
  (18508, 'El Dorado Gate Volume 3', 'Q744038'),
  (18510, 'El Dorado Gate Volume 5', 'Q744038'),
  (18511, 'El Dorado Gate Volume 6', 'Q744038'),
  (18512, 'El Dorado Gate Volume 7', 'Q744038'),
  (18517, 'First Kiss Story II: Anata ga Iru Kara', 'Q14411698'),
  (18520, 'Fushigi no Dungeon: Fuurai no Shiren Gaiden: Onnakenshi Asuka Kenzan!', 'Q744038'),
  (18525, 'Giant Gram: Zen Nihon Pro Wres 2 in Nihon Budoukan', 'Q105221690'),
  (18532, 'Guruguru Onsen 3', 'Q19272838'),
  (18535, 'Harusame Youbi', 'Q14411698'),
  (18543, 'Jahmong', 'Q9318902'),
  (18545, 'Jikkyou Powerful Pro Yakyū Dreamcast Edition', 'Q62019045'),
  (18546, 'Jinsei Game for Dreamcast', 'Q19272838'),
  (18550, 'Kidō Senshi Gundam: Gihren no Yabou – Zeon no Keifu', 'Q472055'),
  (18552, 'The King of Fighters: Dream Match 1999', 'Q846224'),
  (18556, 'Kuon no Kizuna: Sairinshou', 'Q14411698'),
  (18564, 'Marginal', 'Q14411698'),
  (18566, 'Majo no Ochakai', 'Q23916'),
  (18572, 'Mercurius Pretty: End of the Century', 'Q1610017'),
  (18573, 'Metal Wolf', 'Q23916'),
  (18578, 'Missing Parts: The Tantei Stories', 'Q23916'),
  (18579, 'Missing Parts 2: The Tantei Stories', 'Q23916'),
  (18580, 'Missing Parts 3: The Tantei Stories', 'Q23916'),
  (18586, 'Napple Tale: Arsia in Daydream', 'Q1422746'),
  (18606, 'Nobunaga no Yabō: Reppūden', 'Q472055'),
  (18614, 'Patisserie na Nyanko: Hatsukoi wa Ichigo Aji', 'Q23916'),
  (18615, 'Phantasy Star Online Ver. 2', 'Q744038'),
  (18616, 'Pia Carrot e Youkoso!! 2', 'Q1339223'),
  (18616, 'Pia Carrot e Youkoso!! 2', 'Q14411698'),
  (18620, 'Plus Plumb', 'Q54767'),
  (3691, 'Pop''n Music 3 Append Disc', 'Q584105'),
  (18625, 'Prince of Persia: Arabian Nights', 'Q343568'),
  (18626, 'Princess Maker Collection', 'Q1610017'),
  (18631, 'Pro Yakyū Team o Tsukurou!', 'Q62019045'),
  (18632, 'Puyo Puyo Da! Featuring Ellena System', 'Q584105'),
  (18635, 'Renai Chu! Happy Perfect', 'Q14411698'),
  (18640, 'Rune Caster', 'Q1610017'),
  (18641, 'Rune Jade', 'Q744038'),
  (18645, 'Saka Tsuku Tokudaigou 2: J.League Pro Soccer Club o Tsukurou!', 'Q1036289'),
  (18647, 'Sakura Taisen 4: Koi Seyo, Otome', 'Q23916'),
  (18650, 'Samba de Amigo Ver. 2000', 'Q584105'),
  (18651, 'Sangokushi VI with Power-Up Kit', 'Q472055'),
  (18653, 'Segagaga', 'Q1036289'),
  (18654, 'Sega Rally Championship 2', 'Q860750'),
  (18661, 'Sentimental Graffiti: Yakusoku', 'Q1339223'),
  (18676, 'Street Fighter III: Double Impact', 'Q846224'),
  (18677, 'Street Fighter Zero 3: Saikyō-ryū Dōjō for Matching Service', 'Q846224'),
  (18680, 'Super Producers: Mezase Show Biz Kai', 'Q1036289'),
  (18683, 'Super Street Fighter II X for Matching Service', 'Q846224'),
  (18687, 'Tamakyuu', 'Q14411698'),
  (18688, 'Tanaka Torahiko no Uru Toraryuu Shogi: Ibisha Anaguma-hen', 'Q96102031'),
  (18692, 'Tenohira wo, Taiyou ni', 'Q14411698'),
  (18695, 'Tokusatsu Bouken Katsugeki Super Hero Retsuden', 'Q270948'),
  (18704, 'Web Mystery: Yochimu Wo Miru Neko', 'Q23916'),
  (18705, 'Wild Metal', 'Q270948'),
  (18707, 'World Neverland Plus: Orurudo Oukoku Monogatari', 'Q1610017'),
  (18708, 'World Neverland 2 Plus: Pluto Kyouwakoku Monogatari', 'Q1610017'),
  (18712, 'Yuukyuu Gensoukyoku 3: Perpetual Blue', 'Q1610017'),
  (18713, 'Yume Baken ''99 Internet', 'Q108611897');

create temporary table ja_genre_match as
select distinct t.game_id as listed_id, g.id
from ja_genre t
join public.game g on g.title = t.title
where (g.id = t.game_id or (select count(*) from public.game g2 where g2.title = t.title) = 1)
  and not g.genres_reviewed
  and not exists (
    select 1 from public.game_genre gg join public.genre ge on ge.id = gg.genre_id
    where gg.game_id = g.id and cardinality(ge.families) > 0
  );

insert into public.game_genre (game_id, genre_id)
select m.id, ge.id
from ja_genre t
join ja_genre_match m on m.listed_id = t.game_id
join public.genre ge on ge.wikidata_id = t.genre_qid
on conflict do nothing;

drop table ja_genre_match;
drop table ja_genre;
