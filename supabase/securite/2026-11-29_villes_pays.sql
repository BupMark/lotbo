-- RATTRAPAGE VILLE / PAYS (29 nov. 2026)
-- Ticketmaster n'enregistrait ni ville ni pays (seulement dans « lieu » :
-- « adresse, ville, pays ») : ~23 500 événements absents des compteurs, du
-- classement des villes et du suivi de villes. Et des pays écrits de
-- plusieurs façons (Haiti / Haïti, USA / États-Unis / United States…).

-- ── ÉTAPE 1 · APERÇU (lecture seule) ─────────────────────────────────────
-- Ce que le rattrapage Ticketmaster va écrire (les 25 pays les plus fréquents)
WITH t AS (
  SELECT string_to_array(lieu, ', ') AS a
  FROM evenements
  WHERE source = 'ticketmaster' AND (pays IS NULL OR ville IS NULL) AND lieu LIKE '%, %'
)
SELECT trim(a[array_length(a, 1)]) AS pays_trouve, count(*)
FROM t GROUP BY 1 ORDER BY 2 DESC LIMIT 25;

-- ── ÉTAPE 2 · RATTRAPAGE + NORMALISATION (modifie les données) ───────────
BEGIN;

-- 2a. Ticketmaster : ville = avant-dernier segment, pays = dernier segment
WITH t AS (
  SELECT id, string_to_array(lieu, ', ') AS a
  FROM evenements
  WHERE source = 'ticketmaster' AND (pays IS NULL OR ville IS NULL) AND lieu LIKE '%, %'
)
UPDATE evenements e
SET ville = coalesce(nullif(trim(e.ville), ''), nullif(trim(t.a[array_length(t.a, 1) - 1]), '')),
    pays  = coalesce(nullif(trim(e.pays),  ''), nullif(trim(t.a[array_length(t.a, 1)]), ''))
FROM t
WHERE e.id = t.id AND array_length(t.a, 1) >= 2;

-- 2b. Une seule écriture par pays (toutes sources), espaces en trop retirés
UPDATE evenements
SET pays = CASE trim(pays)
  WHEN 'Haiti' THEN 'Haïti'
  WHEN 'HT' THEN 'Haïti'
  WHEN 'États-Unis' THEN 'USA'
  WHEN 'Etats-Unis' THEN 'USA'
  WHEN 'United States' THEN 'USA'
  WHEN 'United States Of America' THEN 'USA'
  WHEN 'United States of America' THEN 'USA'
  WHEN 'US' THEN 'USA'
  WHEN 'Jamaica' THEN 'Jamaïque'
  WHEN 'République démocratique du Congo' THEN 'Congo (RDC)'
  WHEN 'Democratic Republic of Congo' THEN 'Congo (RDC)'
  WHEN 'United Kingdom' THEN 'Royaume-Uni'
  WHEN 'Great Britain' THEN 'Royaume-Uni'
  WHEN 'England' THEN 'Royaume-Uni'
  WHEN 'Angleterre' THEN 'Royaume-Uni'
  WHEN 'Ireland' THEN 'Irlande'
  WHEN 'Germany' THEN 'Allemagne'
  WHEN 'Spain' THEN 'Espagne'
  WHEN 'Italy' THEN 'Italie'
  WHEN 'Netherlands' THEN 'Pays-Bas'
  WHEN 'Belgium' THEN 'Belgique'
  WHEN 'Switzerland' THEN 'Suisse'
  WHEN 'Austria' THEN 'Autriche'
  WHEN 'Sweden' THEN 'Suède'
  WHEN 'Norway' THEN 'Norvège'
  WHEN 'Denmark' THEN 'Danemark'
  WHEN 'Poland' THEN 'Pologne'
  WHEN 'Australia' THEN 'Australie'
  WHEN 'New Zealand' THEN 'Nouvelle-Zélande'
  WHEN 'United Arab Emirates' THEN 'Émirats arabes unis'
  WHEN 'Turkey' THEN 'Turquie'
  WHEN 'Finland' THEN 'Finlande'
  WHEN 'Greece' THEN 'Grèce'
  WHEN 'Czech Republic' THEN 'République tchèque'
  WHEN 'South Africa' THEN 'Afrique du Sud'
  WHEN 'Mexico' THEN 'Mexique'
  WHEN 'Brazil' THEN 'Brésil'
  WHEN 'India' THEN 'Inde'
  WHEN 'Nepal' THEN 'Népal'
  ELSE trim(pays)
END
WHERE pays IS NOT NULL;

-- 2c. Espaces en trop sur les villes
UPDATE evenements SET ville = trim(ville) WHERE ville IS NOT NULL AND ville <> trim(ville);

COMMIT;

-- ── ÉTAPE 3 · CONTRÔLE ────────────────────────────────────────────────────
SELECT
  count(*) FILTER (WHERE pays IS NULL)                           AS sans_pays,
  count(*) FILTER (WHERE ville IS NULL OR trim(ville) = '')      AS sans_ville,
  count(DISTINCT pays)                                           AS pays,
  count(DISTINCT lower(ville))                                   AS villes,
  count(DISTINCT pays)        FILTER (WHERE statut = 'approuve') AS pays_approuves,
  count(DISTINCT lower(ville)) FILTER (WHERE statut = 'approuve') AS villes_approuvees
FROM evenements;
