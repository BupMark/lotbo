-- LOT 7 · STOCKAGE DE FICHIERS ET FONCTIONS
-- À exécuter dans Supabase → SQL Editor. Aucun changement de code requis.
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
-- Retour arrière : en bas du fichier.
--
-- 1. supprimer_compte_utilisateur(p_user_id) : appelable par N'IMPORTE QUI
--    (visiteur compris) alors qu'elle contourne la sécurité. Seul le CRON
--    serveur (clé service) l'utilise → droits retirés à anon/authenticated.
-- 2. Buckets : limites de taille et types d'image (evenements, logos et
--    photos enquêteurs acceptaient n'importe quel fichier, sans limite).
-- 3. covers-organisations : n'importe quel membre pouvait remplacer la
--    couverture de n'importe quelle organisation → owner/admin de l'org.
-- 4. avatars : n'importe quel membre pouvait remplacer l'avatar d'un autre
--    → seulement avatars/<son id>.<ext>.
-- 5. Bucket « Public read » (inutilisé par l'app) : plus d'écriture.
-- 6. Photos enquêteurs (formulaire anonyme) : seulement dans candidats/.

BEGIN;

-- 1. Fonction de suppression de compte : serveur uniquement
REVOKE EXECUTE ON FUNCTION public.supprimer_compte_utilisateur(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.supprimer_compte_utilisateur(uuid) TO service_role;

-- 2. Limites des buckets (images de téléphone : jusqu'à 10 Mo)
UPDATE storage.buckets
SET file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif']
WHERE id = 'evenements';

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/gif','image/svg+xml']
WHERE id = 'logos-organisations';

UPDATE storage.buckets
SET file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg','image/png','image/webp','image/heic','image/heif']
WHERE id = 'enqueteurs-photos';

-- 3. Couvertures d'organisation : dossier <org_id>/, owner ou admin de l'org
DROP POLICY IF EXISTS "Auth update covers 1i6m7oo_0" ON storage.objects;
DROP POLICY IF EXISTS "Auth upload covers 1i6m7oo_0" ON storage.objects;

CREATE POLICY covers_organisations_ecriture_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'covers-organisations'
    AND (
      public.est_admin()
      OR EXISTS (SELECT 1 FROM public.organisations o
                 WHERE o.id::text = (storage.foldername(name))[1] AND o.owner_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.organisation_membres om
                 WHERE om.org_id::text = (storage.foldername(name))[1]
                   AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin'))
    )
  );

CREATE POLICY covers_organisations_ecriture_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'covers-organisations'
    AND (
      public.est_admin()
      OR EXISTS (SELECT 1 FROM public.organisations o
                 WHERE o.id::text = (storage.foldername(name))[1] AND o.owner_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.organisation_membres om
                 WHERE om.org_id::text = (storage.foldername(name))[1]
                   AND om.user_id = auth.uid() AND om.role IN ('owner', 'admin'))
    )
  );

-- 4. Avatars : uniquement le sien (avatars/<user_id>.<ext>)
DROP POLICY IF EXISTS update_avatar_authentifie ON storage.objects;
CREATE POLICY update_avatar_authentifie ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'evenements' AND name LIKE 'avatars/' || auth.uid()::text || '.%');

DROP POLICY IF EXISTS upload_avatar_authentifie ON storage.objects;
CREATE POLICY upload_avatar_authentifie ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'evenements' AND name LIKE 'avatars/' || auth.uid()::text || '.%');

-- Images d'événements : partout sauf dans avatars/ (sauf son propre avatar)
DROP POLICY IF EXISTS "Upload event images 9dtlii_0" ON storage.objects;
CREATE POLICY "Upload event images 9dtlii_0" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'evenements'
    AND (name NOT LIKE 'avatars/%' OR name LIKE 'avatars/' || auth.uid()::text || '.%')
  );

-- 5. Bucket « Public read » : lecture conservée, plus d'écriture
DROP POLICY IF EXISTS "Auth update covers 8ra66l_0" ON storage.objects;
DROP POLICY IF EXISTS "Auth upload covers 8ra66l_0" ON storage.objects;

-- 6. Photos des candidats enquêteurs : seulement dans candidats/
DROP POLICY IF EXISTS enqueteurs_photos_insert_public ON storage.objects;
CREATE POLICY enqueteurs_photos_insert_public ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'enqueteurs-photos' AND name LIKE 'candidats/%');

COMMIT;

-- Contrôles
-- a) doit afficher false / false
SELECT has_function_privilege('anon', 'public.supprimer_compte_utilisateur(uuid)', 'EXECUTE') AS visiteur,
       has_function_privilege('authenticated', 'public.supprimer_compte_utilisateur(uuid)', 'EXECUTE') AS membre;
-- b) limites des buckets
SELECT id, file_size_limit, allowed_mime_types FROM storage.buckets ORDER BY id;

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- BEGIN;
-- GRANT EXECUTE ON FUNCTION public.supprimer_compte_utilisateur(uuid) TO anon, authenticated;
-- UPDATE storage.buckets SET file_size_limit = NULL, allowed_mime_types = NULL
--   WHERE id IN ('evenements', 'logos-organisations', 'enqueteurs-photos');
-- DROP POLICY covers_organisations_ecriture_insert ON storage.objects;
-- DROP POLICY covers_organisations_ecriture_update ON storage.objects;
-- CREATE POLICY "Auth upload covers 1i6m7oo_0" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'covers-organisations');
-- CREATE POLICY "Auth update covers 1i6m7oo_0" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'covers-organisations');
-- DROP POLICY update_avatar_authentifie ON storage.objects;
-- CREATE POLICY update_avatar_authentifie ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'evenements' AND name LIKE 'avatars/%');
-- DROP POLICY upload_avatar_authentifie ON storage.objects;
-- CREATE POLICY upload_avatar_authentifie ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'evenements' AND name LIKE 'avatars/%');
-- DROP POLICY "Upload event images 9dtlii_0" ON storage.objects;
-- CREATE POLICY "Upload event images 9dtlii_0" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'evenements');
-- CREATE POLICY "Auth upload covers 8ra66l_0" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'Public read');
-- CREATE POLICY "Auth update covers 8ra66l_0" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'Public read');
-- DROP POLICY enqueteurs_photos_insert_public ON storage.objects;
-- CREATE POLICY enqueteurs_photos_insert_public ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'enqueteurs-photos');
-- COMMIT;
