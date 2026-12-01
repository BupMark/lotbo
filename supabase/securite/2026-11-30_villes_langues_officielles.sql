-- 30 nov. 2026 — Fiche de ville : langues officielles (Wikidata P37, CC0)
-- Celles de la ville si Wikidata en donne (ex. Bruxelles), sinon celles du pays.
-- Format : { "fr": "Français, créole haïtien", "en": "French, Haitian Creole", ... }
-- Objet vide {} = cherché, rien trouvé. NULL = pas encore cherché.

ALTER TABLE public.villes_infos ADD COLUMN IF NOT EXISTS langues_officielles jsonb;

-- Vérification
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = 'villes_infos' AND column_name = 'langues_officielles') AS colonne_ok,
  count(*) FILTER (WHERE langues_officielles IS NULL AND statut <> 'introuvable') AS fiches_a_completer
FROM public.villes_infos;
