-- LOT 2 · QUOTAS D'USAGE (Scan & Publie, Assistant IA LOTBO, Google Places, Unsplash)
-- À exécuter dans Supabase → SQL Editor AVANT le déploiement du code du lot 2.
-- Si le code est déployé avant, il fonctionne quand même (quota non appliqué,
-- erreur visible dans les logs Vercel) : aucune panne pour les utilisateurs.
--
-- Données conservées : une clé hachée (SHA-256 de l'IP ou de l'id utilisateur,
-- salée et différente chaque jour), un compteur et la date. Aucune IP en clair.
-- Purge automatique des lignes de plus de 7 jours.

BEGIN;

CREATE TABLE IF NOT EXISTS public.quotas_api (
  cle      text    NOT NULL,
  jour     date    NOT NULL DEFAULT current_date,
  compteur integer NOT NULL DEFAULT 0,
  PRIMARY KEY (cle, jour)
);
CREATE INDEX IF NOT EXISTS quotas_api_jour_idx ON public.quotas_api (jour);

-- RLS active sans aucune politique : seule la clé service (serveur) y accède
ALTER TABLE public.quotas_api ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.quotas_api FROM anon, authenticated;

-- Incrémente le compteur du jour et dit si la limite est respectée (atomique)
CREATE OR REPLACE FUNCTION public.consommer_quota(p_cle text, p_limite integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_compteur integer;
BEGIN
  INSERT INTO public.quotas_api (cle, jour, compteur)
  VALUES (p_cle, current_date, 1)
  ON CONFLICT (cle, jour) DO UPDATE SET compteur = public.quotas_api.compteur + 1
  RETURNING compteur INTO v_compteur;

  -- Purge légère, environ 1 appel sur 100
  IF random() < 0.01 THEN
    DELETE FROM public.quotas_api WHERE jour < current_date - 7;
  END IF;

  RETURN v_compteur <= p_limite;
END;
$$;

REVOKE ALL ON FUNCTION public.consommer_quota(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consommer_quota(text, integer) TO service_role;

COMMIT;

-- Contrôle : doit renvoyer quotas_api avec rowsecurity = true
SELECT tablename, rowsecurity FROM pg_tables WHERE tablename = 'quotas_api';
