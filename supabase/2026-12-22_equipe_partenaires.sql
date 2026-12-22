-- ============================================================================
-- LOTBO · Espace partenaires : rôles « responsable » et « membre »
-- À exécuter dans Supabase › SQL Editor AVANT de fusionner la PR. Relançable sans risque.
-- Les personnes déjà invitées deviennent responsables. Rien n'est supprimé.
-- ============================================================================
begin;

alter table public.partenaires_acces
  add column if not exists role text not null default 'responsable' check (role in ('responsable', 'membre')),
  add column if not exists invite_par text;   -- adresse du responsable qui a invité (null : LOTBO)

notify pgrst, 'reload schema';
commit;

-- Contrôle : « responsables » = nombre de personnes déjà invitées, « public_lit » doit afficher false.
select
  count(*) filter (where role = 'responsable') as responsables,
  count(*) filter (where role = 'membre')      as membres,
  has_table_privilege('anon', 'public.partenaires_acces', 'select')
    or has_table_privilege('authenticated', 'public.partenaires_acces', 'select') as public_lit
from public.partenaires_acces;

-- Retour arrière, si besoin (après avoir retiré la PR) :
-- alter table public.partenaires_acces drop column if exists role, drop column if exists invite_par;
