-- Fusion des variantes de Les Cayes (Haïti). Cayes-Jacmel reste à part.
-- 1) Contrôle avant
SELECT ville, pays, count(*) FROM evenements
WHERE ville ILIKE '%cayes%' GROUP BY 1, 2 ORDER BY 3 DESC;

-- 2) Fusion
UPDATE evenements
SET ville = 'Les Cayes'
WHERE ville IN ('Ville des Cayes', 'Aux Cayes', 'Cayes', 'Les cayes', 'LES CAYES')
  AND pays = 'Haïti';

-- 3) Contrôle après (doit montrer Les Cayes et Cayes-Jacmel seulement)
SELECT ville, pays, count(*) FROM evenements
WHERE ville ILIKE '%cayes%' GROUP BY 1, 2 ORDER BY 3 DESC;
