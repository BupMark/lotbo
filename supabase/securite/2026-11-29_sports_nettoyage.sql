-- 29 nov. 2026 — Nettoyage après le 1er passage de correction des matchs (98 corrigés)
-- Concerne uniquement source = 'sports'.

-- 1. Codes pays ISO laissés tels quels → noms français
UPDATE public.evenements SET pays = CASE pays
  WHEN 'MY' THEN 'Malaisie'  WHEN 'AM' THEN 'Arménie'  WHEN 'SG' THEN 'Singapour'
  WHEN 'CN' THEN 'Chine'     WHEN 'MC' THEN 'Monaco'   WHEN 'HU' THEN 'Hongrie'
  WHEN 'RS' THEN 'Serbie'    WHEN 'KZ' THEN 'Kazakhstan' END
WHERE source = 'sports' AND pays IN ('MY','AM','SG','CN','MC','HU','RS','KZ');

-- 2. Matchs de Toronto enregistrés « USA » par l'ancien import (ligue NBA/NHL)
UPDATE public.evenements SET pays = 'Canada'
WHERE source = 'sports' AND ville = 'Toronto' AND pays = 'USA';

-- 3. Quartiers et variantes → ville (coordonnées déjà justes)
UPDATE public.evenements SET ville = CASE ville
  WHEN 'Puente De Vallecas' THEN 'Madrid'
  WHEN 'Fontvieille'        THEN 'Monaco'
  WHEN 'New York City'      THEN 'New York'
  WHEN 'Sepang District'    THEN 'Sepang'
  WHEN 'Villeneuve-D''ascq' THEN 'Villeneuve-d''Ascq' END
WHERE source = 'sports'
  AND ville IN ('Puente De Vallecas','Fontvieille','New York City','Sepang District','Villeneuve-D''ascq');

-- 4. Mauvais rattachements (coordonnées fausses) : remis à vide pour que
--    l'outil les refasse au 2e passage avec la nouvelle méthode
UPDATE public.evenements SET ville = NULL
WHERE source = 'sports' AND ville IN ('Aston Clinton', 'Street', 'Bronxville');

-- 5. Vérification
SELECT ville, pays, count(*) FROM public.evenements
WHERE source = 'sports' AND statut = 'approuve' AND ville IS NOT NULL
GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 30;
