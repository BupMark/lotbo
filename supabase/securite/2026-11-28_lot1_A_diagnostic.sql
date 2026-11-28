-- LOT 1 · BLOC A · DIAGNOSTIC (lecture seule, ne modifie rien)
-- À exécuter AVANT le bloc B. Renvoyer les résultats de chaque requête.

-- A1. Qui est admin dans profiles.role (la future source unique de vérité)
SELECT id, nom, role FROM profiles
WHERE role IN ('admin', 'admin_enqueteur') ORDER BY role;

-- A2. Comptes dont user_metadata contient un rôle (les politiques actuelles
--     font confiance à ce champ, modifiable par l'utilisateur lui-même)
SELECT id, email, raw_user_meta_data->>'role' AS role_metadata, created_at
FROM auth.users
WHERE raw_user_meta_data ? 'role'
ORDER BY (raw_user_meta_data->>'role') = 'admin' DESC, created_at DESC
LIMIT 200;

-- A3. Rôles d'organisation suspects : owner/admin/editeur sans être le
--     propriétaire de l'organisation (signe d'une auto-promotion)
SELECT om.org_id, o.nom, om.user_id, om.role, om.joined_at
FROM organisation_membres om
JOIN organisations o ON o.id = om.org_id
WHERE om.role IN ('owner', 'admin', 'editeur')
  AND o.owner_id IS DISTINCT FROM om.user_id
ORDER BY om.joined_at DESC NULLS LAST
LIMIT 200;

-- A4. Tables où RLS est DÉSACTIVÉE (ouvertes à tous)
SELECT tablename FROM pg_tables
WHERE schemaname = 'public' AND rowsecurity = false ORDER BY tablename;

-- A5. Triggers existants sur profiles et evenements
SELECT tgrelid::regclass AS table_name, tgname, pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
WHERE tgrelid IN ('public.profiles'::regclass, 'public.evenements'::regclass)
  AND NOT tgisinternal;

-- A6. Colonnes de profiles (pour le lot 2 : masquer email, date de naissance…)
SELECT column_name, data_type FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'profiles' ORDER BY ordinal_position;

-- A7. Statuts des événements (écart de 355)
SELECT statut, COUNT(*) FROM evenements GROUP BY statut ORDER BY 2 DESC;
