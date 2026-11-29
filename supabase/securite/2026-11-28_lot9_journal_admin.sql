-- LOT 9 · JOURNAL DES ACTIONS SENSIBLES (F4 de l'audit)
-- À exécuter dans Supabase → SQL Editor. Aucun changement de code requis.
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
--
-- Enregistre automatiquement, quel que soit le chemin (panel admin, routes
-- serveur, SQL Editor) :
--   • profiles            : changement de role / roles_actifs, suppression
--   • evenements          : changement de statut, suppression
--   • organisations       : changement de statut / propriétaire, suppression
--   • organisation_membres: ajout, changement ou retrait d'un rôle
--                           owner / admin / editeur
--   • commentaires        : suppression
--   • enqueteurs          : changement de statut, masquage, suppression
-- Qui : auth.uid() si l'action vient d'une session ; « serveur » (clé service,
-- CRON, scrapers) ou « sql_editor » sinon.
-- Lecture : admin uniquement. Personne ne peut modifier ni effacer le journal
-- depuis l'API. Conservation : 12 mois (purge automatique).

BEGIN;

CREATE TABLE IF NOT EXISTS public.journal_admin (
  id         bigserial PRIMARY KEY,
  cree_le    timestamptz NOT NULL DEFAULT now(),
  acteur     uuid,
  origine    text NOT NULL,            -- authenticated | anon | serveur | sql_editor
  table_nom  text NOT NULL,
  ligne_id   text,
  action     text NOT NULL,            -- INSERT | UPDATE | DELETE
  avant      jsonb,
  apres      jsonb
);
CREATE INDEX IF NOT EXISTS journal_admin_cree_le_idx ON public.journal_admin (cree_le DESC);
CREATE INDEX IF NOT EXISTS journal_admin_table_ligne_idx ON public.journal_admin (table_nom, ligne_id);

ALTER TABLE public.journal_admin ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.journal_admin FROM anon, authenticated;
GRANT SELECT ON public.journal_admin TO authenticated;
DROP POLICY IF EXISTS journal_admin_lecture ON public.journal_admin;
CREATE POLICY journal_admin_lecture ON public.journal_admin
  FOR SELECT TO authenticated USING (public.est_admin());

-- Fonction générique : TG_ARGV = colonnes surveillées
-- (TG_ARGV[0] = 'roles_privilegies' pour organisation_membres)
CREATE OR REPLACE FUNCTION public.journaliser_action()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ancien  jsonb := CASE WHEN TG_OP <> 'INSERT' THEN to_jsonb(OLD) END;
  v_nouveau jsonb := CASE WHEN TG_OP <> 'DELETE' THEN to_jsonb(NEW) END;
  v_avant   jsonb := '{}'::jsonb;
  v_apres   jsonb := '{}'::jsonb;
  v_col     text;
  v_role_jwt text := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
  v_origine text;
  v_ligne   jsonb := coalesce(v_nouveau, v_ancien);
BEGIN
  -- organisation_membres : seulement les rôles qui donnent du pouvoir
  IF TG_ARGV[0] = 'roles_privilegies' THEN
    IF coalesce(v_ancien ->> 'role', '') NOT IN ('owner', 'admin', 'editeur')
       AND coalesce(v_nouveau ->> 'role', '') NOT IN ('owner', 'admin', 'editeur') THEN
      RETURN NULL;
    END IF;
    v_avant := v_ancien; v_apres := v_nouveau;
  ELSIF TG_OP = 'UPDATE' THEN
    FOREACH v_col IN ARRAY TG_ARGV LOOP
      IF (v_ancien -> v_col) IS DISTINCT FROM (v_nouveau -> v_col) THEN
        v_avant := v_avant || jsonb_build_object(v_col, v_ancien -> v_col);
        v_apres := v_apres || jsonb_build_object(v_col, v_nouveau -> v_col);
      END IF;
    END LOOP;
    IF v_avant = '{}'::jsonb THEN
      RETURN NULL;  -- aucune colonne surveillée n'a changé
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    -- on garde un résumé (colonnes surveillées + titre/nom), pas toute la ligne
    FOREACH v_col IN ARRAY TG_ARGV || ARRAY['titre', 'nom', 'user_id', 'evenement_id'] LOOP
      IF v_ancien ? v_col THEN
        v_avant := v_avant || jsonb_build_object(v_col, v_ancien -> v_col);
      END IF;
    END LOOP;
    v_apres := NULL;
  ELSE
    RETURN NULL;
  END IF;

  v_origine := CASE
    WHEN v_role_jwt IN ('authenticated', 'anon') THEN v_role_jwt
    WHEN v_role_jwt = 'service_role' THEN 'serveur'
    ELSE 'sql_editor'
  END;

  INSERT INTO public.journal_admin (acteur, origine, table_nom, ligne_id, action, avant, apres)
  VALUES (auth.uid(), v_origine, TG_TABLE_NAME, v_ligne ->> 'id', TG_OP, v_avant, v_apres);

  -- Purge légère des entrées de plus de 12 mois (environ 1 fois sur 200)
  IF random() < 0.005 THEN
    DELETE FROM public.journal_admin WHERE cree_le < now() - interval '12 months';
  END IF;

  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.journaliser_action() FROM PUBLIC, anon, authenticated;

-- Déclencheurs (AFTER : n'empêchent jamais l'action, la tracent seulement)
DROP TRIGGER IF EXISTS trg_journal_profiles ON public.profiles;
CREATE TRIGGER trg_journal_profiles
  AFTER UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.journaliser_action('role', 'roles_actifs');

DROP TRIGGER IF EXISTS trg_journal_evenements ON public.evenements;
CREATE TRIGGER trg_journal_evenements
  AFTER UPDATE OR DELETE ON public.evenements
  FOR EACH ROW EXECUTE FUNCTION public.journaliser_action('statut');

DROP TRIGGER IF EXISTS trg_journal_organisations ON public.organisations;
CREATE TRIGGER trg_journal_organisations
  AFTER UPDATE OR DELETE ON public.organisations
  FOR EACH ROW EXECUTE FUNCTION public.journaliser_action('statut', 'owner_id', 'verifie', 'badge_verifie');

DROP TRIGGER IF EXISTS trg_journal_organisation_membres ON public.organisation_membres;
CREATE TRIGGER trg_journal_organisation_membres
  AFTER INSERT OR UPDATE OR DELETE ON public.organisation_membres
  FOR EACH ROW EXECUTE FUNCTION public.journaliser_action('roles_privilegies');

DROP TRIGGER IF EXISTS trg_journal_commentaires ON public.commentaires;
CREATE TRIGGER trg_journal_commentaires
  AFTER DELETE ON public.commentaires
  FOR EACH ROW EXECUTE FUNCTION public.journaliser_action('contenu');

DROP TRIGGER IF EXISTS trg_journal_enqueteurs ON public.enqueteurs;
CREATE TRIGGER trg_journal_enqueteurs
  AFTER UPDATE OR DELETE ON public.enqueteurs
  FOR EACH ROW EXECUTE FUNCTION public.journaliser_action('statut', 'fiche_masquee');

COMMIT;

-- Contrôle : 6 déclencheurs
SELECT tgrelid::regclass AS table_nom, tgname
FROM pg_trigger WHERE tgname LIKE 'trg_journal_%' ORDER BY 1;

-- ── Consulter le journal (exemple) ──────────────────────────────────────────
-- SELECT j.cree_le, coalesce(p.nom, j.origine) AS qui, j.table_nom, j.action, j.avant, j.apres
-- FROM journal_admin j LEFT JOIN profiles p ON p.id = j.acteur
-- ORDER BY j.cree_le DESC LIMIT 50;

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- BEGIN;
-- DROP TRIGGER IF EXISTS trg_journal_profiles ON public.profiles;
-- DROP TRIGGER IF EXISTS trg_journal_evenements ON public.evenements;
-- DROP TRIGGER IF EXISTS trg_journal_organisations ON public.organisations;
-- DROP TRIGGER IF EXISTS trg_journal_organisation_membres ON public.organisation_membres;
-- DROP TRIGGER IF EXISTS trg_journal_commentaires ON public.commentaires;
-- DROP TRIGGER IF EXISTS trg_journal_enqueteurs ON public.enqueteurs;
-- COMMIT;
