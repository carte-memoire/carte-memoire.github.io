-- =====================================================================
-- Carte Mémoire · Pays des studios et origine des jeux, depuis Wikidata (CC0)
-- Fichier GÉNÉRÉ par scripts/import-origins.mjs le 2026-12-01.
--
-- 3 studios reçoivent leur pays (P17, sinon siège P159, sinon P495) ;
-- 57 jeux d'origine encore inconnue reçoivent leur pays d'origine (P495).
-- Seulement les réponses uniques ; rien de ce qui est déjà renseigné n'est remplacé.
-- =====================================================================

update public.company c
set country = v.country
from (values
  ('Q100350796', 'JP'),
  ('Q1517669', 'FR'),
  ('Q3436367', 'NO')
) as v (wikidata_id, country)
where c.wikidata_id = v.wikidata_id and c.country is null;

-- Après les studios : on ne complète que les jeux dont l'origine reste inconnue
update public.game g
set origin_country = v.country
from (values
  ('Q1050284', 'JP'),
  ('Q1068778', 'US'),
  ('Q107094144', 'JP'),
  ('Q1070984', 'US'),
  ('Q11256589', 'JP'),
  ('Q11257728', 'JP'),
  ('Q11304539', 'JP'),
  ('Q11320571', 'JP'),
  ('Q11343093', 'JP'),
  ('Q113641578', 'US'),
  ('Q1442177', 'US'),
  ('Q19315928', 'JP'),
  ('Q19711632', 'JP'),
  ('Q198092', 'JP'),
  ('Q2292272', 'JP'),
  ('Q2333435', 'DE'),
  ('Q2388752', 'JP'),
  ('Q2435959', 'JP'),
  ('Q2563067', 'US'),
  ('Q2704683', 'JP'),
  ('Q2742904', 'JP'),
  ('Q2744316', 'JP'),
  ('Q2746704', 'JP'),
  ('Q2825592', 'JP'),
  ('Q282623', 'US'),
  ('Q2957721', 'JP'),
  ('Q3008580', 'FR'),
  ('Q3023258', 'JP'),
  ('Q3179631', 'US'),
  ('Q3230288', 'US'),
  ('Q3477711', 'US'),
  ('Q390004', 'JP'),
  ('Q3945197', 'JP'),
  ('Q3945199', 'JP'),
  ('Q4017621', 'GB'),
  ('Q4046400', 'JP'),
  ('Q4854894', 'FR'),
  ('Q5050077', 'JP'),
  ('Q5138374', 'JP'),
  ('Q5229396', 'US'),
  ('Q5558381', 'AU'),
  ('Q6135133', 'JP'),
  ('Q6380977', 'JP'),
  ('Q65043784', 'JP'),
  ('Q6890071', 'JP'),
  ('Q7162104', 'JP'),
  ('Q726545', 'US'),
  ('Q7312286', 'JP'),
  ('Q743803', 'GB'),
  ('Q7440692', 'JP'),
  ('Q7446167', 'US'),
  ('Q7578001', 'GB'),
  ('Q8075425', 'JP'),
  ('Q8189027', 'JP'),
  ('Q842474', 'JP'),
  ('Q899527', 'JP'),
  ('Q929820', 'JP')
) as v (wikidata_id, country)
where g.wikidata_id = v.wikidata_id and g.origin_country is null and public.origin(g) is null;
