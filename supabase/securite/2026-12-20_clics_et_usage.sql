-- ════════════════════════════════════════════════════════════════════
-- Audit action 9 (20 déc. 2026) : clics vers les billetteries + usage mensuel
-- À exécuter dans Supabase › SQL Editor, bloc par bloc.
-- Aucune donnée existante n'est modifiée ni supprimée.
-- ════════════════════════════════════════════════════════════════════

-- ── Bloc 0 : diagnostic (lecture seule) ───────────────────────────────
-- Fonctions qui lisent vues_evenements / partages_evenements et leur mode.
-- Si une ligne affiche « security_definer = false », NE PAS lancer le bloc 3.
select p.proname, p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prokind = 'f'
  and (pg_get_functiondef(p.oid) ilike '%vues_evenements%'
    or pg_get_functiondef(p.oid) ilike '%partages_evenements%');

-- ── Bloc 1 : table des clics sortants ────────────────────────────────
-- Un clic = quelqu'un quitte LOTBO vers la billetterie ou le lien en ligne
-- d'un événement. Pas d'identifiant de membre : seulement l'identifiant de
-- session anonyme déjà utilisé pour les vues.
create table if not exists public.clics_sortants (
  id bigserial primary key,
  evenement_id uuid not null references public.evenements(id) on delete cascade,
  type text not null check (type in ('billetterie', 'en_ligne')),
  session_id text,
  source text,
  domaine text,
  created_at timestamptz not null default now()
);

create index if not exists clics_sortants_evenement_idx on public.clics_sortants (evenement_id);
create index if not exists clics_sortants_date_idx on public.clics_sortants (created_at);

alter table public.clics_sortants enable row level security;
-- Aucune politique : seule l'API (clé service) écrit et lit.
revoke all on public.clics_sortants from anon, authenticated;

-- ── Bloc 2 : usage mensuel (tableau de bord admin) ───────────────────
create or replace function public.usage_mensuel(nb_mois integer default 12)
returns table (
  mois text,
  evenements_crees bigint,
  evenements_membres bigint,
  nouveaux_membres bigint,
  vues bigint,
  visiteurs bigint,
  partages bigint,
  clics_billetterie bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with bornes as (
    select generate_series(
      date_trunc('month', now()) - make_interval(months => greatest(nb_mois, 1) - 1),
      date_trunc('month', now()),
      interval '1 month'
    ) as debut
  )
  select
    to_char(b.debut, 'YYYY-MM') as mois,
    (select count(*) from evenements e where e.created_at >= b.debut and e.created_at < b.debut + interval '1 month'),
    (select count(*) from evenements e where e.created_at >= b.debut and e.created_at < b.debut + interval '1 month' and e.user_id is not null),
    (select count(*) from profiles p where p.created_at >= b.debut and p.created_at < b.debut + interval '1 month'),
    (select count(*) from vues_evenements v where v.created_at >= b.debut and v.created_at < b.debut + interval '1 month'),
    (select count(distinct coalesce(v.user_id::text, v.session_id)) from vues_evenements v where v.created_at >= b.debut and v.created_at < b.debut + interval '1 month'),
    (select count(*) from partages_evenements s where s.created_at >= b.debut and s.created_at < b.debut + interval '1 month'),
    (select count(*) from clics_sortants c where c.created_at >= b.debut and c.created_at < b.debut + interval '1 month')
  from bornes b
  order by b.debut;
$$;

revoke all on function public.usage_mensuel(integer) from public, anon, authenticated;
grant execute on function public.usage_mensuel(integer) to service_role;

-- ── Bloc 3 : fermer la lecture publique des vues et partages ─────────
-- Constat du 20 déc. : la clé publique lit vues_evenements (13 794 lignes)
-- et partages_evenements avec le user_id : on voit quel membre a regardé
-- quel événement. L'app ne lit ces tables que côté serveur (clé service).
-- Lancer seulement si le bloc 0 n'a montré aucune fonction « false ».
revoke select on public.vues_evenements from anon, authenticated;
revoke select on public.partages_evenements from anon, authenticated;

-- ── Bloc 4 : vérification ────────────────────────────────────────────
select
  has_table_privilege('anon', 'public.clics_sortants', 'select')      as anon_lit_clics,       -- attendu false
  has_table_privilege('anon', 'public.vues_evenements', 'select')     as anon_lit_vues,        -- attendu false
  has_table_privilege('anon', 'public.partages_evenements', 'select') as anon_lit_partages,    -- attendu false
  has_function_privilege('anon', 'public.usage_mensuel(integer)', 'execute') as anon_usage;   -- attendu false
select * from public.usage_mensuel(3);

-- ── Retour arrière (si besoin) ───────────────────────────────────────
-- grant select on public.vues_evenements to anon, authenticated;
-- grant select on public.partages_evenements to anon, authenticated;
-- drop function if exists public.usage_mensuel(integer);
-- drop table if exists public.clics_sortants;
