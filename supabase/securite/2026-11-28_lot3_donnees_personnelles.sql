-- LOT 3 · DONNÉES PERSONNELLES ET NEWSLETTER
-- À exécuter dans Supabase → SQL Editor, APRÈS le déploiement du code du lot 3
-- (la page /desinscription doit déjà utiliser la fonction desinscrire_newsletter).
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
-- Retour arrière : en bas du fichier.
--
-- 1. profiles : un visiteur NON connecté ne lit plus que les colonnes publiques
--    (nom, photo, points, niveau, badges…). Date de naissance, genre,
--    consentements, préférences, parrainage, demande de suppression : fermés.
--    (Pour les membres connectés : lot 4, avec une fonction « mon profil ».)
-- 2. abonnements : fin de la suppression libre par n'importe qui ; la
--    désinscription passe par une fonction qui ne supprime que l'e-mail donné.

BEGIN;

-- 1. profiles : droits de colonne pour anon --------------------------------
REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (
  id, nom, photo_url, role, badge, points, points_utilisateur,
  points_organisateur, points_total, niveau, roles_actifs, visible_ansanm,
  charte_acceptee, charte_contributeur, charte_organisateur,
  anniversaire_public, carte_anniversaire_url, referral_code,
  created_at, updated_at
) ON public.profiles TO anon;

-- Un visiteur non connecté n'écrit jamais dans profiles
REVOKE INSERT, UPDATE, DELETE ON public.profiles FROM anon;

-- 2. abonnements : désinscription contrôlée --------------------------------
CREATE OR REPLACE FUNCTION public.desinscrire_newsletter(p_email text)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nb integer;
BEGIN
  IF p_email IS NULL OR length(trim(p_email)) < 3 OR position('@' IN p_email) = 0 THEN
    RETURN 0;
  END IF;
  DELETE FROM public.abonnements WHERE lower(email) = lower(trim(p_email));
  GET DIAGNOSTICS v_nb = ROW_COUNT;
  RETURN v_nb;
END;
$$;
REVOKE ALL ON FUNCTION public.desinscrire_newsletter(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.desinscrire_newsletter(text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS desinscription_par_email ON public.abonnements;

COMMIT;

-- Contrôles
-- a) doit renvoyer 0 ligne (aucune colonne sensible lisible par anon)
SELECT column_name FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'profiles' AND grantee = 'anon'
  AND privilege_type = 'SELECT'
  AND column_name IN ('date_naissance', 'genre', 'consent_cgu', 'parrain_id', 'suppression_demandee_at');
-- b) doit renvoyer 0 ligne (plus de suppression ouverte sur abonnements)
SELECT policyname FROM pg_policies
WHERE tablename = 'abonnements' AND cmd = 'DELETE' AND 'anon' = ANY (roles);

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- BEGIN;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO anon;
-- CREATE POLICY desinscription_par_email ON public.abonnements
--   FOR DELETE TO anon, authenticated USING (true);
-- COMMIT;
