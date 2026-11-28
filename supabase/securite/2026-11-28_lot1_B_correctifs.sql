-- LOT 1 · BLOC B · CORRECTIFS RLS CRITIQUES (modifie la sécurité de la base)
-- À exécuter APRÈS le bloc A, en une seule fois, dans Supabase → SQL Editor.
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
-- Retour arrière : fichier 2026-11-28_lot1_C_retour_arriere.sql
--
-- Ce bloc ferme :
--  1. les politiques qui font confiance à user_metadata.role (modifiable par
--     l'utilisateur lui-même) → remplacées par profiles.role via est_admin()
--  2. l'auto-promotion via profiles.role / points / niveau (trigger)
--  3. la publication directe ou la ré-approbation par un simple membre (trigger)
--  4. l'auto-promotion owner/admin dans n'importe quelle organisation
--  5. l'écriture libre de transactions_points, suppression_sources_bloquees,
--     push_subscriptions, evenement_themes, participations au nom d'autrui

BEGIN;

-- 0. Garde-fou : au moins un admin doit exister dans profiles.role,
--    sinon le panel admin deviendrait inaccessible.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE role = 'admin') THEN
    RAISE EXCEPTION 'Aucun profil avec role = admin : arrêt, rien n''est appliqué';
  END IF;
END $$;

-- 1. Fonctions utilitaires ---------------------------------------------------
CREATE OR REPLACE FUNCTION public.est_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;
REVOKE ALL ON FUNCTION public.est_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.est_admin() TO anon, authenticated, service_role;

-- Vrai seulement pour une requête venant du navigateur (clé anon ou session
-- utilisateur). Faux pour la clé service (routes serveur, scrapers, CRON) et
-- pour le SQL Editor.
CREATE OR REPLACE FUNCTION public.appel_client()
RETURNS boolean
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', ''
  ) IN ('anon', 'authenticated');
$$;

-- 2. Protection de profiles ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.proteger_colonnes_profil()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_old   jsonb;
  v_reset jsonb;
BEGIN
  IF NOT public.appel_client() OR public.est_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.role IS NOT NULL AND NEW.role NOT IN ('membre', 'contributeur') THEN
      NEW.role := 'membre';
    END IF;
    -- Remet les compteurs à zéro (les clés absentes de la table sont ignorées)
    NEW := jsonb_populate_record(NEW, '{"points":0,"points_total":0,"points_utilisateur":0,"points_organisateur":0,"niveau":null,"badge":null}'::jsonb);
    IF EXISTS (SELECT 1 FROM unnest(coalesce(NEW.roles_actifs, ARRAY[]::text[])) AS r
               WHERE r NOT IN ('membre', 'contributeur', 'organisateur')) THEN
      NEW.roles_actifs := NULL;
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE : seule transition de rôle permise au client = membre <-> contributeur
  IF NEW.role IS DISTINCT FROM OLD.role
     AND NOT (coalesce(OLD.role, 'membre') IN ('membre', 'contributeur')
              AND coalesce(NEW.role, '') IN ('membre', 'contributeur')) THEN
    NEW.role := OLD.role;
  END IF;

  -- Colonnes jamais modifiables depuis le navigateur : on remet l'ancienne valeur
  v_old := to_jsonb(OLD);
  SELECT coalesce(jsonb_object_agg(k, v_old -> k), '{}'::jsonb) INTO v_reset
  FROM unnest(ARRAY['id', 'points', 'points_total', 'points_utilisateur', 'points_organisateur', 'niveau', 'badge']) AS k
  WHERE v_old ? k;
  NEW := jsonb_populate_record(NEW, v_reset);

  -- roles_actifs : le client peut seulement ajouter membre / contributeur /
  -- organisateur (jamais contributeur_terrain ni un rôle admin)
  IF NEW.roles_actifs IS DISTINCT FROM OLD.roles_actifs AND EXISTS (
       SELECT 1 FROM unnest(coalesce(NEW.roles_actifs, ARRAY[]::text[])) AS r
       WHERE r NOT IN ('membre', 'contributeur', 'organisateur')
         AND NOT (r = ANY (coalesce(OLD.roles_actifs, ARRAY[]::text[])))
     ) THEN
    NEW.roles_actifs := OLD.roles_actifs;
  END IF;

  -- Parrainage : définissable une seule fois
  IF v_old ? 'parrain_id' AND (v_old ->> 'parrain_id') IS NOT NULL THEN
    NEW := jsonb_populate_record(NEW, jsonb_build_object('parrain_id', v_old -> 'parrain_id'));
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_colonnes_profil ON public.profiles;
CREATE TRIGGER trg_proteger_colonnes_profil
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.proteger_colonnes_profil();

-- 3. Protection de evenements (modération) -------------------------------------
CREATE OR REPLACE FUNCTION public.proteger_moderation_evenement()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_role  text;
  v_old   jsonb;
  v_reset jsonb;
BEGIN
  IF NOT public.appel_client() OR public.est_admin() THEN
    RETURN NEW;
  END IF;

  SELECT role INTO v_role FROM public.profiles WHERE id = auth.uid();
  -- roles_actifs est désormais protégé par trg_proteger_colonnes_profil :
  -- on peut s'y fier pour contributeur_terrain (même règle que app/ajouter)
  IF EXISTS (SELECT 1 FROM public.profiles
             WHERE id = auth.uid() AND 'contributeur_terrain' = ANY (coalesce(roles_actifs, ARRAY[]::text[]))) THEN
    v_role := 'contributeur_terrain';
  END IF;

  IF TG_OP = 'INSERT' THEN
    -- On ne crée pas un événement au nom de quelqu'un d'autre
    IF NEW.user_id IS NOT NULL AND NEW.user_id <> auth.uid() THEN
      NEW.user_id := auth.uid();
    END IF;
    -- Publication directe réservée aux contributeurs terrain (règle de app/ajouter)
    IF NEW.statut IS DISTINCT FROM 'en_attente'
       AND NOT (NEW.statut = 'approuve' AND v_role IN ('contributeur_terrain', 'admin_enqueteur')) THEN
      NEW.statut := 'en_attente';
    END IF;
    NEW := jsonb_populate_record(NEW, '{"mis_en_avant":false,"mis_en_avant_ville":null,"mis_en_avant_jusqu_au":null}'::jsonb);
    RETURN NEW;
  END IF;

  -- UPDATE par le propriétaire : pas d'auto-approbation, pas de transfert,
  -- pas de mise en avant
  IF NEW.statut IS DISTINCT FROM OLD.statut AND NEW.statut = 'approuve' THEN
    NEW.statut := OLD.statut;
  END IF;
  v_old := to_jsonb(OLD);
  SELECT coalesce(jsonb_object_agg(k, v_old -> k), '{}'::jsonb) INTO v_reset
  FROM unnest(ARRAY['id', 'user_id', 'source', 'source_id', 'mis_en_avant', 'mis_en_avant_ville', 'mis_en_avant_jusqu_au']) AS k
  WHERE v_old ? k;
  NEW := jsonb_populate_record(NEW, v_reset);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_moderation_evenement ON public.evenements;
CREATE TRIGGER trg_proteger_moderation_evenement
  BEFORE INSERT OR UPDATE ON public.evenements
  FOR EACH ROW EXECUTE FUNCTION public.proteger_moderation_evenement();

-- 4. Politiques user_metadata → est_admin() -----------------------------------
DROP POLICY IF EXISTS admin_suppression_abonnements ON public.abonnements;
CREATE POLICY admin_suppression_abonnements ON public.abonnements
  FOR DELETE TO authenticated USING (public.est_admin());

DROP POLICY IF EXISTS admin_lecture_abonnements ON public.abonnements;
CREATE POLICY admin_lecture_abonnements ON public.abonnements
  FOR SELECT TO authenticated USING (public.est_admin());

DROP POLICY IF EXISTS admin_suppression_commentaires ON public.commentaires;
CREATE POLICY admin_suppression_commentaires ON public.commentaires
  FOR DELETE TO authenticated USING (public.est_admin());

DROP POLICY IF EXISTS admin_acces_total_themes ON public.evenement_themes;
CREATE POLICY admin_acces_total_themes ON public.evenement_themes
  FOR ALL TO authenticated USING (public.est_admin()) WITH CHECK (public.est_admin());

DROP POLICY IF EXISTS admin_acces_total ON public.evenements;
CREATE POLICY admin_acces_total ON public.evenements
  FOR ALL TO authenticated USING (public.est_admin()) WITH CHECK (public.est_admin());

DROP POLICY IF EXISTS admin_update_evenements ON public.evenements;
CREATE POLICY admin_update_evenements ON public.evenements
  FOR UPDATE TO authenticated USING (public.est_admin()) WITH CHECK (public.est_admin());

DROP POLICY IF EXISTS admin_lecture_push ON public.push_subscriptions;
CREATE POLICY admin_lecture_push ON public.push_subscriptions
  FOR SELECT TO authenticated USING (public.est_admin());

-- 5. Écritures ouvertes à fermer ---------------------------------------------
-- push_subscriptions : écrit uniquement par /api/push-subscribe (clé service)
DROP POLICY IF EXISTS insertion_push_ouverte ON public.push_subscriptions;

-- transactions_points : écrit uniquement par /api/points (clé service)
DROP POLICY IF EXISTS "Insert transactions service" ON public.transactions_points;

-- suppression_sources_bloquees : lu/écrit uniquement par les routes serveur
-- (la clé service contourne RLS ; cette politique ouvrait la table à tous)
DROP POLICY IF EXISTS service_role_full ON public.suppression_sources_bloquees;

-- evenement_themes : seulement pour ses propres événements
DROP POLICY IF EXISTS insertion_ouverte_themes ON public.evenement_themes;
CREATE POLICY insertion_ouverte_themes ON public.evenement_themes
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.evenements e
    WHERE e.id = evenement_themes.evenement_id AND e.user_id = auth.uid()
  ));

-- organisation_membres : on ne peut s'ajouter que comme 'lecteur' (suivre),
-- ou comme 'owner' de l'organisation qu'on vient de créer soi-même
DROP POLICY IF EXISTS org_membres_insert_self ON public.organisation_membres;
CREATE POLICY org_membres_insert_self ON public.organisation_membres
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND (
      role = 'lecteur'
      OR (role = 'owner' AND EXISTS (
        SELECT 1 FROM public.organisations o
        WHERE o.id = organisation_membres.org_id AND o.owner_id = auth.uid()
      ))
    )
  );

-- participations : anonyme (user_id nul) ou soi-même, jamais au nom d'autrui
DROP POLICY IF EXISTS insert_participation ON public.participations;
CREATE POLICY insert_participation ON public.participations
  FOR INSERT TO public
  WITH CHECK (user_id IS NULL OR user_id = auth.uid());

COMMIT;

-- Vérification après exécution (doit lister 0 politique avec user_metadata)
SELECT tablename, policyname FROM pg_policies
WHERE schemaname = 'public'
  AND (coalesce(qual, '') ILIKE '%user_metadata%' OR coalesce(with_check, '') ILIKE '%user_metadata%');
