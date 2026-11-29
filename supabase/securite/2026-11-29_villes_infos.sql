-- 29 nov. 2026 — Fiche de ville (page ville, étape 2)
-- Données Wikidata (CC0), extraits Wikipédia (CC BY-SA 4.0), photo Wikimedia
-- Commons (licence et auteur affichés). Remplie par /api/admin/villes-infos.

CREATE TABLE IF NOT EXISTS public.villes_infos (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ville            text NOT NULL,
  pays             text NOT NULL,
  wikidata_id      text,                 -- ex. Q1048 ; NULL si introuvable
  statut           text NOT NULL DEFAULT 'auto' CHECK (statut IN ('auto', 'verifie', 'introuvable')),
  population       bigint,
  population_annee int,
  region           jsonb,                -- { "fr": "Sud-Est", "en": "Sud-Est", ... }
  descriptions     jsonb,                -- descriptions courtes Wikidata par langue
  extraits         jsonb,                -- résumés Wikipédia par langue
  liens_wikipedia  jsonb,                -- { "fr": "https://fr.wikipedia.org/wiki/…", "ht": … }
  latitude         double precision,
  longitude        double precision,
  image_url        text,                 -- vignette Commons (1280 px)
  image_page       text,                 -- page du fichier sur Commons
  image_auteur     text,
  image_licence    text,
  maj              timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ville, pays)
);

ALTER TABLE public.villes_infos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS villes_infos_lecture ON public.villes_infos;
CREATE POLICY villes_infos_lecture ON public.villes_infos
  FOR SELECT TO anon, authenticated USING (true);
-- Aucune politique d'écriture : seule la clé service (serveur) écrit.
REVOKE INSERT, UPDATE, DELETE ON public.villes_infos FROM anon, authenticated;

-- Villes sans fiche, par nombre d'événements approuvés (pour remplir les plus visitées d'abord)
CREATE OR REPLACE FUNCTION public.villes_sans_fiche(p_limite int DEFAULT 10)
RETURNS TABLE (ville text, pays text, evenements bigint)
LANGUAGE sql STABLE
SET search_path = public
AS $$
  SELECT e.ville, e.pays, count(*) AS evenements
  FROM public.evenements e
  LEFT JOIN public.villes_infos v ON v.ville = e.ville AND v.pays = e.pays
  WHERE e.statut = 'approuve'
    AND coalesce(trim(e.ville), '') <> '' AND coalesce(trim(e.pays), '') <> ''
    AND v.id IS NULL
  GROUP BY e.ville, e.pays
  ORDER BY count(*) DESC
  LIMIT greatest(1, least(p_limite, 50));
$$;
REVOKE EXECUTE ON FUNCTION public.villes_sans_fiche(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.villes_sans_fiche(int) TO service_role;

-- Vérification
SELECT count(*) AS fiches FROM public.villes_infos;
SELECT * FROM public.villes_sans_fiche(5);
