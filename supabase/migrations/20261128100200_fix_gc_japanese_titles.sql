-- =====================================================================
-- Carte Mémoire · GameCube : sept titres japonais corrigés
-- Écrit à la main le 2026-11-28.
--
-- L'import Wikidata nomme une version japonaise d'après le libellé japonais de l'élément.
-- Comparés à la liste japonaise des jeux GameCube de Wikipédia
-- (« ニンテンドー ゲームキューブのゲームタイトル一覧 »), sept libellés ne sont pas le titre
-- de la boîte GameCube :
--   - Disney Sports Soccer porte dans Wikidata le titre du football américain ;
--   - Harvest Moon: Magical Melody est sorti au Japon sous le titre « … for ワールド »
--     (le jeu d'origine, « 牧場物語 しあわせの詩 », a sa propre fiche) ;
--   - Resident Evil (le remake) : sans la précision « (リメイク版) » ;
--   - FIFA 2002, FIFA 2003, 18 Wheeler et Nintendo Puzzle Collection : le titre de leur
--     version japonaise GameCube, pas celui de la série ou d'une autre console.
-- Seule la version japonaise GameCube est touchée, et seulement si elle porte encore le
-- libellé importé.
-- =====================================================================

update public.release r
set local_title = v.title
from (values
  ('Q5282474', 'ディズニースポーツ：アメリカンフットボール', 'ディズニースポーツ：サッカー'),
  ('Q2291672', '牧場物語 しあわせの詩', '牧場物語 しあわせの詩 for ワールド'),
  ('Q622336', 'バイオハザード (リメイク版)', 'バイオハザード'),
  ('Q2420183', 'FIFA サッカー2002', 'FIFA2002 Road to FIFA WORLD CUP'),
  ('Q2080005', 'FIFA サッカー2003', 'FIFA2003 ヨーロッパサッカー'),
  ('Q1289512', 'エイティーン・ホイーラー', '18WHEELER'),
  ('Q3342056', 'NINTENDOパズルコレクション', 'ニンテンドーパズルコレクション')
) as v (qid, imported, title)
join public.game g on g.wikidata_id = v.qid
join public.platform p on p.short_name = 'GC'
where r.game_id = g.id and r.platform_id = p.id and r.zone = 'NTSC-J' and r.local_title = v.imported;
