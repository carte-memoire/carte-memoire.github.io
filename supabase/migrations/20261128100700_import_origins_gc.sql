-- =====================================================================
-- Carte Mémoire · Pays des studios et origine des jeux, depuis Wikidata (CC0)
-- Fichier GÉNÉRÉ par scripts/import-origins.mjs le 2026-12-01.
--
-- 4 studios reçoivent leur pays (P17, sinon siège P159, sinon P495) ;
-- 68 jeux d'origine encore inconnue reçoivent leur pays d'origine (P495).
-- Seulement les réponses uniques ; rien de ce qui est déjà renseigné n'est remplacé.
-- =====================================================================

update public.company c
set country = v.country
from (values
  ('Q1266653', 'BE'),
  ('Q1484338', 'JP'),
  ('Q3547645', 'FR'),
  ('Q7140488', 'GB')
) as v (wikidata_id, country)
where c.wikidata_id = v.wikidata_id and c.country is null;

-- Après les studios : on ne complète que les jeux dont l'origine reste inconnue
update public.game g
set origin_country = v.country
from (values
  ('Q1056069', 'JP'),
  ('Q1068962', 'JP'),
  ('Q1129937', 'JP'),
  ('Q12220750', 'JP'),
  ('Q1456914', 'JP'),
  ('Q161202', 'US'),
  ('Q1619582', 'US'),
  ('Q1886410', 'JP'),
  ('Q1955352', 'JP'),
  ('Q1988611', 'JP'),
  ('Q2049867', 'JP'),
  ('Q2052640', 'JP'),
  ('Q2101882', 'JP'),
  ('Q2196889', 'JP'),
  ('Q2267615', 'FR'),
  ('Q2291672', 'JP'),
  ('Q2297702', 'JP'),
  ('Q2322709', 'CA'),
  ('Q2353071', 'US'),
  ('Q2480047', 'JP'),
  ('Q2628757', 'US'),
  ('Q2689491', 'CA'),
  ('Q2713879', 'JP'),
  ('Q2745625', 'GB'),
  ('Q275950', 'JP'),
  ('Q2900446', 'JP'),
  ('Q310003', 'JP'),
  ('Q3198040', 'US'),
  ('Q3284320', 'US'),
  ('Q3459396', 'JP'),
  ('Q3755172', 'JP'),
  ('Q3908348', 'GB'),
  ('Q392778', 'US'),
  ('Q4038969', 'US'),
  ('Q4051592', 'GB'),
  ('Q440046', 'US'),
  ('Q4940645', 'JP'),
  ('Q5230176', 'US'),
  ('Q5305061', 'US'),
  ('Q539018', 'US'),
  ('Q54307', 'US'),
  ('Q5505258', 'US'),
  ('Q5510786', 'GB'),
  ('Q5574531', 'JP'),
  ('Q558962', 'GB'),
  ('Q5610340', 'GB'),
  ('Q56688278', 'US'),
  ('Q56702757', 'US'),
  ('Q56702758', 'US'),
  ('Q56702759', 'US'),
  ('Q56939', 'JP'),
  ('Q587752', 'JP'),
  ('Q6181685', 'US'),
  ('Q6200941', 'US'),
  ('Q622336', 'JP'),
  ('Q665785', 'US'),
  ('Q6720303', 'US'),
  ('Q6767299', 'JP'),
  ('Q6804975', 'JP'),
  ('Q7310105', 'GB'),
  ('Q753892', 'CA'),
  ('Q775291', 'US'),
  ('Q7801503', 'US'),
  ('Q7824415', 'JP'),
  ('Q794367', 'FR'),
  ('Q866397', 'US'),
  ('Q936413', 'JP'),
  ('Q953855', 'JP')
) as v (wikidata_id, country)
where g.wikidata_id = v.wikidata_id and g.origin_country is null and public.origin(g) is null;
