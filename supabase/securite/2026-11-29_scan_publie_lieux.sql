-- 29 nov. 2026 — 10 événements « Scan & Publie » au pays ou au point incohérent.
-- Coordonnées de remplacement = centre de la commune (à affiner par l'admin).

-- Pays faux, point juste
UPDATE public.evenements SET pays = 'Bénin', ville = 'Azovè'
WHERE id = '0ec18f62-b82a-4ba1-b118-025a2e3b13f3';                       -- Adjapiano Party (Bénin)
UPDATE public.evenements SET pays = 'Haïti', ville = 'Limbé'
WHERE id = 'ab56c2c5-79fb-4756-84c3-4e40e52cbdea';                       -- Bibliothèque Georges Castera, Limbé

-- Majuscules (JACMEL / HAÏTI)
UPDATE public.evenements SET ville = 'Jacmel', pays = 'Haïti'
WHERE id IN ('6a953029-7ca8-4371-972b-3a6ecdb9fcf7', 'cccccd6c-cd03-4621-afba-1ed888aed9c7');

-- Point placé dans un autre pays : remis au centre de la commune
UPDATE public.evenements SET latitude = 18.2342, longitude = -72.5348
WHERE id = '8841df5b-5c5b-4d52-8ac7-266ee526b216';                       -- APOTHEOSE, Jacmel (était à Cancún)
UPDATE public.evenements SET latitude = 18.4314, longitude = -72.8667
WHERE id = '9e372633-4025-4ee7-9cf6-ba79d4e2ac86';                       -- Bananier, Petit-Goâve (était en Guadeloupe)
UPDATE public.evenements SET latitude = 19.0500, longitude = -72.4667
WHERE id = 'dae819ee-2168-4fef-ba36-6e67a94ed3a9';                       -- Verrettes (était à Abidjan)
UPDATE public.evenements SET latitude = 19.1667, longitude = -72.1333
WHERE id = '79edb339-14ec-4fe6-b3b4-df43dd202f81';                       -- Maïssade (était en Rép. dominicaine)
UPDATE public.evenements SET latitude = 18.1833, longitude = -72.7500
WHERE id = '41b7b23a-0988-4814-a82f-f5cab0b9b5d0';                       -- Bainet (était au Québec)

-- Confirmé par Handgod : l'École Notre-Dame de la Sagesse est à Petit-Goâve
UPDATE public.evenements
SET ville = 'Petit-Goâve', pays = 'Haïti',
    lieu = 'École Notre-Dame de la Sagesse, Petit-Goâve'
WHERE id = 'e5953fd7-02df-4ffe-95b3-01c5a4d5116b';                       -- Grande Finale GENIE ENDS
