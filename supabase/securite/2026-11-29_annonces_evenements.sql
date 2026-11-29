-- ANNONCE UNIQUE DES ÉVÉNEMENTS (29 nov. 2026)
-- Bug : chaque réapprobation (hors ligne → en ligne) renvoyait « Nouvel
-- événement » à toute la liste (constaté le 28 nov. : deux envois du même
-- événement à 15 h 37 et 20 h 55).
-- À exécuter dans Supabase → SQL Editor. Tout est dans une transaction.

BEGIN;

CREATE TABLE IF NOT EXISTS public.annonces_evenements (
  evenement_id uuid PRIMARY KEY REFERENCES public.evenements(id) ON DELETE CASCADE,
  annonce_le   timestamptz NOT NULL DEFAULT now()
);

-- Serveur uniquement (clé service) : RLS active, aucune règle, aucun droit client
ALTER TABLE public.annonces_evenements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.annonces_evenements FROM anon, authenticated;

-- Tous les événements déjà publiés ou retirés sont considérés comme annoncés
INSERT INTO public.annonces_evenements (evenement_id, annonce_le)
SELECT id, coalesce(created_at, now())
FROM public.evenements
WHERE statut IN ('approuve', 'hors_ligne')
ON CONFLICT (evenement_id) DO NOTHING;

COMMIT;

-- Contrôle : nombre d'événements marqués comme déjà annoncés (~41 500)
SELECT count(*) AS deja_annonces FROM public.annonces_evenements;
