-- ============================================================================
-- LOTBO · Historique public des modifications d'un événement (21 déc. 2026)
-- Onglet « Historique » de la page événement, comme « Voir l'historique » sur
-- Wikipédia : qui a changé quoi, quand, avec l'avant et l'après.
--
-- À exécuter par le fondateur dans Supabase › SQL Editor, APRÈS la fusion de la PR
-- (la page lit cette table ; tant qu'elle n'existe pas, l'onglet affiche seulement
-- la création de la fiche).
-- Tout est dans une transaction : à la moindre erreur, rien n'est appliqué.
--
-- Ce que fait le script :
--   1. crée la table evenements_historique (une ligne par modification) ;
--   2. un déclencheur AFTER UPDATE sur evenements y écrit automatiquement l'avant
--      et l'après des champs visibles de la fiche, quel que soit le chemin
--      (page Modifier, panel admin, correction acceptée, scrapers, SQL Editor) ;
--      les compteurs, le statut de modération et la visibilité ne sont PAS suivis ;
--   3. reprend les corrections déjà acceptées (propositions_modifications) pour
--      que l'historique ne commence pas vide.
-- Lecture : seulement par le serveur (clé service), qui ajoute le nom des auteurs
-- et vérifie que l'événement est public. Personne ne peut écrire ni effacer
-- l'historique depuis l'API.
-- ============================================================================

BEGIN;

-- 1. Table
CREATE TABLE IF NOT EXISTS public.evenements_historique (
  id             bigserial PRIMARY KEY,
  evenement_id   uuid NOT NULL REFERENCES public.evenements(id) ON DELETE CASCADE,
  cree_le        timestamptz NOT NULL DEFAULT now(),
  auteur_id      uuid,                 -- auth.uid() de la personne ; NULL = serveur / SQL Editor
  origine        text NOT NULL,        -- authenticated | serveur | sql_editor | proposition
  proposition_id text,                 -- correction acceptée à l'origine de la modification
  avant          jsonb NOT NULL,       -- { champ: ancienne valeur } (seulement les champs changés)
  apres          jsonb NOT NULL        -- { champ: nouvelle valeur }
);
CREATE INDEX IF NOT EXISTS evenements_historique_evenement_idx
  ON public.evenements_historique (evenement_id, cree_le DESC);

ALTER TABLE public.evenements_historique ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.evenements_historique FROM anon, authenticated;
REVOKE ALL ON SEQUENCE public.evenements_historique_id_seq FROM anon, authenticated;

COMMENT ON TABLE public.evenements_historique IS
  'Historique public des modifications des fiches événement (onglet Historique, 21 déc. 2026). Écrit par le déclencheur trg_historique_evenements.';

-- 2. Déclencheur
CREATE OR REPLACE FUNCTION public.historiser_evenement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ancien   jsonb := to_jsonb(OLD);
  v_nouveau  jsonb := to_jsonb(NEW);
  v_avant    jsonb := '{}'::jsonb;
  v_apres    jsonb := '{}'::jsonb;
  v_col      text;
  v_role_jwt text := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
  -- Champs visibles sur la fiche. Ni compteurs, ni statut, ni visibilité.
  v_colonnes text[] := ARRAY[
    'titre', 'organisateur', 'description', 'categorie',
    'date', 'date_fin', 'heure_debut', 'heure_fin',
    'nom_lieu', 'adresse', 'lieu', 'ville', 'pays', 'latitude', 'longitude',
    'prix', 'acces', 'lien', 'image_url', 'annule_at'
  ];
BEGIN
  FOREACH v_col IN ARRAY v_colonnes LOOP
    IF v_ancien ? v_col AND (v_ancien -> v_col) IS DISTINCT FROM (v_nouveau -> v_col) THEN
      v_avant := v_avant || jsonb_build_object(v_col, v_ancien -> v_col);
      v_apres := v_apres || jsonb_build_object(v_col, v_nouveau -> v_col);
    END IF;
  END LOOP;

  IF v_avant = '{}'::jsonb THEN
    RETURN NULL;  -- aucun champ visible n'a changé (vues, likes, statut…)
  END IF;

  INSERT INTO public.evenements_historique (evenement_id, auteur_id, origine, avant, apres)
  VALUES (
    NEW.id,
    auth.uid(),
    CASE
      WHEN v_role_jwt IN ('authenticated', 'anon') THEN 'authenticated'
      WHEN v_role_jwt = 'service_role' THEN 'serveur'
      ELSE 'sql_editor'
    END,
    v_avant,
    v_apres
  );
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.historiser_evenement() FROM PUBLIC, anon, authenticated;

-- AFTER : n'empêche jamais la modification, la trace seulement
DROP TRIGGER IF EXISTS trg_historique_evenements ON public.evenements;
CREATE TRIGGER trg_historique_evenements
  AFTER UPDATE ON public.evenements
  FOR EACH ROW EXECUTE FUNCTION public.historiser_evenement();

-- 3. Reprise des corrections déjà acceptées (une seule fois : ignorées si déjà reprises)
--    Date : celle de la proposition (la date d'acceptation n'était pas enregistrée).
--    created_at est sans fuseau : lu comme de l'heure UTC.
INSERT INTO public.evenements_historique (evenement_id, cree_le, auteur_id, origine, proposition_id, avant, apres)
SELECT p.evenement_id,
       coalesce(p.created_at::timestamp AT TIME ZONE 'UTC', now()),
       p.proposant_id,
       'proposition',
       p.id::text,
       jsonb_build_object(p.champ_modifie, p.ancienne_valeur),
       jsonb_build_object(p.champ_modifie, p.nouvelle_valeur)
FROM public.propositions_modifications p
JOIN public.evenements e ON e.id = p.evenement_id
WHERE p.statut = 'acceptee'
  AND NOT EXISTS (SELECT 1 FROM public.evenements_historique h WHERE h.proposition_id = p.id::text);

COMMIT;

-- Contrôle 1 : le déclencheur existe (1 ligne)
SELECT tgname FROM pg_trigger WHERE tgname = 'trg_historique_evenements';

-- Contrôle 2 : corrections reprises (nombre)
SELECT count(*) AS corrections_reprises FROM public.evenements_historique WHERE origine = 'proposition';

-- ── RETOUR ARRIÈRE (ne pas exécuter sauf panne) ───────────────────────────
-- BEGIN;
-- DROP TRIGGER IF EXISTS trg_historique_evenements ON public.evenements;
-- DROP FUNCTION IF EXISTS public.historiser_evenement();
-- DROP TABLE IF EXISTS public.evenements_historique;
-- COMMIT;
