-- LOT 1 · BLOC C · RETOUR ARRIÈRE (à n'utiliser qu'en cas de panne après le bloc B)
-- Restaure exactement les politiques relevées le 28 novembre 2026 (export F1)
-- et retire les triggers. ⚠ Rouvre les failles : à utiliser le temps de corriger.

BEGIN;

DROP TRIGGER IF EXISTS trg_proteger_colonnes_profil ON public.profiles;
DROP TRIGGER IF EXISTS trg_proteger_moderation_evenement ON public.evenements;

DROP POLICY IF EXISTS admin_suppression_abonnements ON public.abonnements;
CREATE POLICY admin_suppression_abonnements ON public.abonnements FOR DELETE TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin');
DROP POLICY IF EXISTS admin_lecture_abonnements ON public.abonnements;
CREATE POLICY admin_lecture_abonnements ON public.abonnements FOR SELECT TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin');
DROP POLICY IF EXISTS admin_suppression_commentaires ON public.commentaires;
CREATE POLICY admin_suppression_commentaires ON public.commentaires FOR DELETE TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin');
DROP POLICY IF EXISTS admin_acces_total_themes ON public.evenement_themes;
CREATE POLICY admin_acces_total_themes ON public.evenement_themes FOR ALL TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin')
  WITH CHECK (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin');
DROP POLICY IF EXISTS admin_acces_total ON public.evenements;
CREATE POLICY admin_acces_total ON public.evenements FOR ALL TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin')
  WITH CHECK ((((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin') OR (statut = 'en_attente'));
DROP POLICY IF EXISTS admin_update_evenements ON public.evenements;
CREATE POLICY admin_update_evenements ON public.evenements FOR UPDATE TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin')
  WITH CHECK (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin');
DROP POLICY IF EXISTS admin_lecture_push ON public.push_subscriptions;
CREATE POLICY admin_lecture_push ON public.push_subscriptions FOR SELECT TO authenticated
  USING (((auth.jwt() -> 'user_metadata') ->> 'role') = 'admin');

CREATE POLICY insertion_push_ouverte ON public.push_subscriptions FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Insert transactions service" ON public.transactions_points FOR INSERT TO authenticated WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY service_role_full ON public.suppression_sources_bloquees FOR ALL TO public USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS insertion_ouverte_themes ON public.evenement_themes;
CREATE POLICY insertion_ouverte_themes ON public.evenement_themes FOR INSERT TO public WITH CHECK (true);
DROP POLICY IF EXISTS org_membres_insert_self ON public.organisation_membres;
CREATE POLICY org_membres_insert_self ON public.organisation_membres FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS insert_participation ON public.participations;
CREATE POLICY insert_participation ON public.participations FOR INSERT TO public WITH CHECK (true);

COMMIT;
