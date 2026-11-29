-- LOT 6 · DERNIERS PETITS TROUS DE LA BASE
-- À exécuter dans Supabase → SQL Editor, APRÈS le déploiement du code du lot 6.
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
--
-- 1. supporters : plus d'e-mails ni d'identifiants Stripe lisibles par tous
--    (le mur public de lotbo.app/supporters garde ses 7 colonnes) ; fin de
--    l'insertion libre (n'importe qui pouvait s'inscrire « supporter » et
--    obtenir le badge). Le webhook Stripe utilise la clé service : inchangé.
-- 2. propositions_modifications : lisibles seulement par leur auteur, le
--    propriétaire de l'événement et l'admin ; on ne propose qu'en son nom.
-- 3. enqueteurs_consentements : plus d'insertion anonyme directe (le
--    formulaire passe par la route serveur).
-- 4. participations : un visiteur non connecté ne voit plus qui participe
--    (user_id), seulement le nombre.

BEGIN;

-- 1. supporters
REVOKE SELECT ON public.supporters FROM anon, authenticated;
GRANT SELECT (nom, affichage, pseudonyme, ville, palier, montant, created_at)
  ON public.supporters TO anon, authenticated;
DROP POLICY IF EXISTS supporters_insert ON public.supporters;

-- 2. propositions_modifications
DROP POLICY IF EXISTS prop_mod_select ON public.propositions_modifications;
CREATE POLICY prop_mod_select ON public.propositions_modifications
  FOR SELECT TO authenticated
  USING (
    proposant_id = auth.uid()
    OR public.est_admin()
    OR EXISTS (SELECT 1 FROM public.evenements e
               WHERE e.id = propositions_modifications.evenement_id AND e.user_id = auth.uid())
  );
DROP POLICY IF EXISTS prop_mod_insert ON public.propositions_modifications;
CREATE POLICY prop_mod_insert ON public.propositions_modifications
  FOR INSERT TO authenticated
  WITH CHECK (proposant_id = auth.uid());

-- 3. enqueteurs_consentements
DROP POLICY IF EXISTS consentements_insert_public ON public.enqueteurs_consentements;

-- 4. participations (anon : nombre seulement)
REVOKE SELECT ON public.participations FROM anon;
GRANT SELECT (evenement_id, session_id) ON public.participations TO anon;

COMMIT;

-- Contrôle : doit renvoyer 0 ligne
SELECT tablename, policyname FROM pg_policies
WHERE schemaname = 'public'
  AND policyname IN ('supporters_insert', 'consentements_insert_public')
UNION ALL
SELECT 'supporters', column_name FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'supporters' AND grantee = 'anon'
  AND privilege_type = 'SELECT' AND column_name IN ('email', 'stripe_payment_id', 'user_id');

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- BEGIN;
-- GRANT SELECT ON public.supporters TO anon, authenticated;
-- CREATE POLICY supporters_insert ON public.supporters FOR INSERT TO anon, authenticated WITH CHECK (true);
-- DROP POLICY prop_mod_select ON public.propositions_modifications;
-- CREATE POLICY prop_mod_select ON public.propositions_modifications FOR SELECT TO anon, authenticated USING (true);
-- DROP POLICY prop_mod_insert ON public.propositions_modifications;
-- CREATE POLICY prop_mod_insert ON public.propositions_modifications FOR INSERT TO authenticated WITH CHECK (true);
-- CREATE POLICY consentements_insert_public ON public.enqueteurs_consentements FOR INSERT TO anon, authenticated WITH CHECK (true);
-- GRANT SELECT ON public.participations TO anon;
-- COMMIT;
