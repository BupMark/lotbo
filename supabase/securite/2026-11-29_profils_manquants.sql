-- 29 nov. 2026 — Créer les profils manquants (15 comptes de mai-juin 2026)
-- Cause : inscriptions Google/email avant le 2 juin, profil jamais créé.
-- Le compte technique de surveillance est exclu. Idempotent (ON CONFLICT).

-- Étape 1 : aperçu (lecture seule)
SELECT u.id,
       coalesce(nullif(u.raw_user_meta_data->>'full_name',''),
                nullif(u.raw_user_meta_data->>'name',''),
                split_part(u.email,'@',1)) AS nom,
       u.created_at::date AS inscrit_le
FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL AND u.email NOT ILIKE '%+surveillance@%'
ORDER BY u.created_at;

-- Étape 2 : création
INSERT INTO public.profiles (id, nom, role, created_at)
SELECT u.id,
       coalesce(nullif(u.raw_user_meta_data->>'full_name',''),
                nullif(u.raw_user_meta_data->>'name',''),
                split_part(u.email,'@',1)),
       'membre',
       u.created_at
FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL AND u.email NOT ILIKE '%+surveillance@%'
ON CONFLICT (id) DO NOTHING;

-- Étape 3 : vérification (attendu : 1 ligne, le compte de surveillance)
SELECT count(*) AS sans_profil FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id WHERE p.id IS NULL;
