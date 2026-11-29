-- LOT 8 · AVERTISSEMENTS DU SECURITY ADVISOR SUPABASE (28 nov. 2026)
-- À exécuter dans Supabase → SQL Editor. Aucun changement de code requis.
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
--
-- Corrigé ici :
--  1. 6 fonctions sans search_path fixe (0011) → search_path = public
--  2. log_evenement_approuve (fonction de déclencheur) : plus appelable via l'API
--  3. enqueteurs-photos : un visiteur pouvait LISTER toutes les photos des
--     candidats (données personnelles). Les liens publics des photos
--     continuent de fonctionner : seule la liste est fermée.
--
-- Laissé volontairement (expliqué dans le rapport d'audit) :
--  - INSERT ouverts sur abonnements (newsletter), enquetes_terrain (formulaire
--    terrain), signalements (signaler un contenu), vues_organisations (compteur)
--  - listing des buckets d'images publiques (evenements, logos, covers) : images
--    déjà publiques, et l'envoi avec « upsert » a besoin de cette lecture
--  - desinscrire_newsletter (visiteurs), mon_profil (membres) : voulus
--  - est_admin : renvoie seulement vrai/faux sur soi-même ; appelée par les
--    déclencheurs de protection, y compris pour les requêtes de visiteurs

BEGIN;

-- 1. search_path fixe sur toutes les versions de ces fonctions
DO $$
DECLARE
  f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS signature
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('stats_app', 'stats_landing', 'supprimer_compte_utilisateur',
                        'increment_fiches_total', 'log_evenement_approuve',
                        'stats_temporelles_evenements')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', f.signature);
  END LOOP;
END $$;

-- 2. Fonction de déclencheur : pas d'appel direct via l'API
REVOKE EXECUTE ON FUNCTION public.log_evenement_approuve() FROM PUBLIC, anon, authenticated;

-- 3. Photos des candidats enquêteurs : plus de listing public
DROP POLICY IF EXISTS enqueteurs_photos_lecture_publique ON storage.objects;

COMMIT;

-- Contrôle : 6 lignes, toutes avec search_path=public
SELECT p.proname, p.proconfig
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('stats_app', 'stats_landing', 'supprimer_compte_utilisateur',
                    'increment_fiches_total', 'log_evenement_approuve',
                    'stats_temporelles_evenements');

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- CREATE POLICY enqueteurs_photos_lecture_publique ON storage.objects
--   FOR SELECT TO public USING (bucket_id = 'enqueteurs-photos');
