-- 29 nov. 2026 — Compléter ville/pays manquants par l'événement voisin (≤ 5 km)
-- 508 événements approuvés sans ville ou sans pays, tous géolocalisés.
-- On ne remplit que les champs vides ; un pays déjà présent n'est jamais modifié.
-- Les ~239 au-delà de 5 km seront traités par géocodage inverse (étape séparée).

-- BLOC 1 (lecture seule) : aperçu par ville attribuée
WITH cibles AS (
  SELECT id, latitude, longitude, ville, pays
  FROM public.evenements
  WHERE statut = 'approuve' AND latitude IS NOT NULL AND longitude IS NOT NULL
    AND (coalesce(trim(pays),'') = '' OR coalesce(trim(ville),'') = '')
),
proche AS (
  SELECT c.id, c.ville AS ville_avant, c.pays AS pays_avant,
         r.ville AS ville_voisin, r.pays AS pays_voisin,
         111.32 * sqrt(power(r.latitude - c.latitude, 2)
           + power((r.longitude - c.longitude) * cos(radians(c.latitude)), 2)) AS km
  FROM cibles c
  JOIN LATERAL (
    SELECT e.ville, e.pays, e.latitude, e.longitude
    FROM public.evenements e
    WHERE e.statut = 'approuve'
      AND coalesce(trim(e.ville),'') <> '' AND coalesce(trim(e.pays),'') <> ''
      AND e.latitude  BETWEEN c.latitude  - 0.05 AND c.latitude  + 0.05
      AND e.longitude BETWEEN c.longitude - 0.07 AND c.longitude + 0.07
      AND (coalesce(trim(c.pays),'') = '' OR e.pays = c.pays)
    ORDER BY power(e.latitude - c.latitude, 2) + power(e.longitude - c.longitude, 2)
    LIMIT 1
  ) r ON true
)
SELECT pays_voisin AS pays, ville_voisin AS ville, count(*) AS evenements,
       round(max(km)::numeric, 1) AS km_max
FROM proche WHERE km <= 5
GROUP BY 1, 2 ORDER BY 3 DESC;

-- BLOC 2 : correction (même calcul, puis mise à jour)
WITH cibles AS (
  SELECT id, latitude, longitude, ville, pays
  FROM public.evenements
  WHERE statut = 'approuve' AND latitude IS NOT NULL AND longitude IS NOT NULL
    AND (coalesce(trim(pays),'') = '' OR coalesce(trim(ville),'') = '')
),
proche AS (
  SELECT c.id, r.ville AS ville_voisin, r.pays AS pays_voisin,
         111.32 * sqrt(power(r.latitude - c.latitude, 2)
           + power((r.longitude - c.longitude) * cos(radians(c.latitude)), 2)) AS km
  FROM cibles c
  JOIN LATERAL (
    SELECT e.ville, e.pays, e.latitude, e.longitude
    FROM public.evenements e
    WHERE e.statut = 'approuve'
      AND coalesce(trim(e.ville),'') <> '' AND coalesce(trim(e.pays),'') <> ''
      AND e.latitude  BETWEEN c.latitude  - 0.05 AND c.latitude  + 0.05
      AND e.longitude BETWEEN c.longitude - 0.07 AND c.longitude + 0.07
      AND (coalesce(trim(c.pays),'') = '' OR e.pays = c.pays)
    ORDER BY power(e.latitude - c.latitude, 2) + power(e.longitude - c.longitude, 2)
    LIMIT 1
  ) r ON true
)
UPDATE public.evenements e
SET ville = CASE WHEN coalesce(trim(e.ville),'') = '' THEN
              CASE p.ville_voisin
                WHEN 'Pinheiros'           THEN 'São Paulo'
                WHEN 'Vila Nova Conceição' THEN 'São Paulo'
                WHEN 'Santo Amaro'         THEN 'São Paulo'
                WHEN 'Leblon'              THEN 'Rio de Janeiro'
                WHEN 'Jardim Botânico'     THEN 'Rio de Janeiro'
                WHEN 'Cernobbio (Como)'    THEN 'Cernobbio'
                ELSE p.ville_voisin END
            ELSE e.ville END,
    pays  = CASE WHEN coalesce(trim(e.pays),'')  = '' THEN p.pays_voisin  ELSE e.pays  END
FROM proche p
WHERE e.id = p.id AND p.km <= 5
  -- Kyabram (28) : à vérifier avant d'attribuer ; Cerâmica : quartier ambigu
  AND p.ville_voisin NOT IN ('Kyabram', 'Cerâmica');

-- BLOC 3 (vérification) : restants sans ville ou sans pays (attendu : ~239)
SELECT coalesce(source,'manuel') AS source, count(*) AS restants
FROM public.evenements
WHERE statut = 'approuve'
  AND (coalesce(trim(pays),'') = '' OR coalesce(trim(ville),'') = '')
GROUP BY 1 ORDER BY 2 DESC;
