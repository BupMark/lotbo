-- LOT 4 · PROFILS PRIVÉS POUR LES MEMBRES CONNECTÉS
-- À exécuter dans Supabase → SQL Editor, APRÈS le déploiement du code du lot 4
-- (/profil et /consent doivent déjà lire via mon_profil()).
-- Tout est dans une transaction : en cas d'erreur, rien n'est appliqué.
-- Retour arrière : en bas du fichier.
--
-- Un membre connecté ne lit plus, chez les AUTRES membres : date de naissance,
-- genre, consentements, préférences de notification, demande de suppression…
-- Il lit toujours ses propres données via la fonction mon_profil().

BEGIN;

-- 1. Sa propre ligne complète, et rien d'autre
CREATE OR REPLACE FUNCTION public.mon_profil()
RETURNS SETOF public.profiles
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT * FROM public.profiles WHERE id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.mon_profil() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mon_profil() TO authenticated, service_role;

-- 2. Colonnes lisibles par un membre connecté (sur tous les profils)
REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (
  id, nom, photo_url, role, badge, points, points_utilisateur,
  points_organisateur, points_total, niveau, roles_actifs, visible_ansanm,
  charte_acceptee, charte_contributeur, charte_organisateur,
  anniversaire_public, carte_anniversaire_url, referral_code,
  created_at, updated_at,
  -- faible sensibilité, lues directement par l'app pour soi-même
  langue_preference, parrain_id, last_seen_ansanm, derniere_celebration_ville_vue
) ON public.profiles TO authenticated;

COMMIT;

-- Contrôle : doit renvoyer 0 ligne
SELECT column_name FROM information_schema.column_privileges
WHERE table_schema = 'public' AND table_name = 'profiles'
  AND grantee = 'authenticated' AND privilege_type = 'SELECT'
  AND column_name IN ('date_naissance', 'genre', 'consent_cgu', 'notif_commentaires', 'suppression_demandee_at');

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- GRANT SELECT ON public.profiles TO authenticated;
