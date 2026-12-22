-- ============================================================================
-- LOTBO · Comptabilité privée du fondateur (22 déc. 2026)
-- Page Admin › Comptabilité : recettes, dépenses, échéances, tâches, crédits, reçus.
--
-- Accès : la base elle-même vérifie chaque lecture et chaque écriture (RLS).
-- Il faut être admin ET figurer dans comptabilite_acces. Un autre admin ne voit rien.
-- La liste d'accès et les montants repris du tableur ne sont PAS dans ce fichier :
-- ils sont dans un script séparé, remis au fondateur, pour ne pas les publier dans le dépôt.
-- Relançable sans risque : rien n'est effacé.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.comptabilite_acces (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  cree_le timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.comptabilite_acces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.comptabilite_acces FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.comptabilite_autorisee()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.comptabilite_acces a
    JOIN public.profiles p ON p.id = a.user_id
    WHERE a.user_id = auth.uid() AND p.role = 'admin'
  );
$$;
REVOKE ALL ON FUNCTION public.comptabilite_autorisee() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.comptabilite_autorisee() TO authenticated;

CREATE TABLE IF NOT EXISTS public.comptabilite_depenses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date_depense    date,                 -- NULL = date inconnue
  date_approx     boolean NOT NULL DEFAULT false,
  fournisseur     text NOT NULL CHECK (length(btrim(fournisseur)) BETWEEN 1 AND 200),
  description     text,
  categorie       text NOT NULL DEFAULT 'autre'
    CHECK (categorie IN ('infrastructure', 'outils', 'ia', 'stores', 'marketing', 'juridique', 'autre')),
  montant         numeric(12, 2) CHECK (montant >= 0),   -- NULL = montant inconnu
  devise          text NOT NULL DEFAULT 'USD' CHECK (devise IN ('USD', 'EUR', 'GBP', 'HTG')),
  statut          text NOT NULL DEFAULT 'paye' CHECK (statut IN ('paye', 'a_confirmer', 'annule')),
  recurrence      text NOT NULL DEFAULT 'unique' CHECK (recurrence IN ('unique', 'mensuel', 'annuel')),
  moyen_paiement  text,
  note            text,
  recu_chemin     text,                 -- fichier du bucket privé comptabilite-recus
  cree_le         timestamptz NOT NULL DEFAULT now(),
  modifie_le      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT comptabilite_paye_a_un_montant CHECK (statut <> 'paye' OR montant IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.comptabilite_echeances (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service       text NOT NULL CHECK (length(btrim(service)) BETWEEN 1 AND 200),
  -- paiement = une somme à payer ; fin_plan = un plan, un essai ou une clé qui se termine
  nature        text NOT NULL DEFAULT 'paiement' CHECK (nature IN ('paiement', 'fin_plan')),
  categorie     text NOT NULL DEFAULT 'autre'
    CHECK (categorie IN ('infrastructure', 'outils', 'ia', 'stores', 'marketing', 'juridique', 'autre')),
  montant       numeric(12, 2) CHECK (montant >= 0),
  devise        text NOT NULL DEFAULT 'USD' CHECK (devise IN ('USD', 'EUR', 'GBP', 'HTG')),
  periodicite   text NOT NULL DEFAULT 'mensuel' CHECK (periodicite IN ('unique', 'mensuel', 'annuel')),
  echeance      date,
  date_approx   boolean NOT NULL DEFAULT false,
  decision      text NOT NULL DEFAULT 'a_decider' CHECK (decision IN ('garder', 'a_decider', 'abandonner')),
  terminee      boolean NOT NULL DEFAULT false,
  note          text,
  cree_le       timestamptz NOT NULL DEFAULT now(),
  modifie_le    timestamptz NOT NULL DEFAULT now()
);

-- Recettes : les ventes (chiffre d'affaires) sont comptées à part des contributions et subventions.
CREATE TABLE IF NOT EXISTS public.comptabilite_recettes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date_recette    date,
  date_approx     boolean NOT NULL DEFAULT false,
  source          text NOT NULL CHECK (length(btrim(source)) BETWEEN 1 AND 200),
  description     text,
  type            text NOT NULL DEFAULT 'vente' CHECK (type IN ('vente', 'contribution', 'subvention', 'autre_recette')),
  montant         numeric(12, 2) NOT NULL CHECK (montant >= 0),   -- montant brut encaissé
  frais           numeric(12, 2) CHECK (frais >= 0),              -- frais retenus (Stripe…), NULL = inconnus
  devise          text NOT NULL DEFAULT 'USD' CHECK (devise IN ('USD', 'EUR', 'GBP', 'HTG')),
  note            text,
  recu_chemin     text,
  ref_externe     text UNIQUE,          -- paiement Stripe : évite de compter deux fois la même recette
  cree_le         timestamptz NOT NULL DEFAULT now(),
  modifie_le      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comptabilite_taches (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  titre         text NOT NULL CHECK (length(btrim(titre)) BETWEEN 1 AND 200),
  echeance      date,
  faite         boolean NOT NULL DEFAULT false,
  note          text,
  cree_le       timestamptz NOT NULL DEFAULT now(),
  modifie_le    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.comptabilite_credits (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  programme     text NOT NULL CHECK (length(btrim(programme)) BETWEEN 1 AND 200),
  montant       numeric(12, 2) CHECK (montant >= 0),
  reste         numeric(12, 2) CHECK (reste >= 0),
  devise        text NOT NULL DEFAULT 'USD' CHECK (devise IN ('USD', 'EUR', 'GBP', 'HTG')),
  statut        text NOT NULL DEFAULT 'a_verifier' CHECK (statut IN ('actif', 'a_verifier', 'termine')),
  expiration    date,
  date_approx   boolean NOT NULL DEFAULT false,
  note          text,
  cree_le       timestamptz NOT NULL DEFAULT now(),
  modifie_le    timestamptz NOT NULL DEFAULT now()
);

-- Taux de change indicatifs, modifiables dans la page : 1 unité = X USD
CREATE TABLE IF NOT EXISTS public.comptabilite_taux (
  devise      text PRIMARY KEY CHECK (devise IN ('USD', 'EUR', 'GBP', 'HTG')),
  taux_usd    numeric(14, 6) NOT NULL CHECK (taux_usd > 0),
  modifie_le  timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.comptabilite_taux (devise, taux_usd)
VALUES ('USD', 1), ('EUR', 1.08), ('GBP', 1.27), ('HTG', 0.0076)
ON CONFLICT (devise) DO NOTHING;

CREATE OR REPLACE FUNCTION public.comptabilite_modifie_le()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.modifie_le := now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['comptabilite_depenses', 'comptabilite_recettes', 'comptabilite_echeances', 'comptabilite_taches', 'comptabilite_credits', 'comptabilite_taux'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS comptabilite_fondateur ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY comptabilite_fondateur ON public.%I FOR ALL TO authenticated USING ((SELECT public.comptabilite_autorisee())) WITH CHECK ((SELECT public.comptabilite_autorisee()))', t);
    EXECUTE format('DROP TRIGGER IF EXISTS trg_modifie_le ON public.%I', t);
    EXECUTE format('CREATE TRIGGER trg_modifie_le BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.comptabilite_modifie_le()', t);
  END LOOP;
END;
$$;

-- Serveur seulement : rappels par e-mail (lecture) et contributions Stripe (ajout)
GRANT SELECT ON public.comptabilite_acces, public.comptabilite_echeances, public.comptabilite_credits, public.comptabilite_taches TO service_role;
GRANT SELECT, INSERT ON public.comptabilite_recettes TO service_role;

-- Reçus : bucket privé, 10 Mo par fichier, images et PDF
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('comptabilite-recus', 'comptabilite-recus', false, 10485760,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = false, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS comptabilite_recus_fondateur ON storage.objects;
CREATE POLICY comptabilite_recus_fondateur ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'comptabilite-recus' AND (SELECT public.comptabilite_autorisee()))
  WITH CHECK (bucket_id = 'comptabilite-recus' AND (SELECT public.comptabilite_autorisee()));

COMMIT;
