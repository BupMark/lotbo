-- ============================================================================
-- LOTBO · Espace partenaires (MokiliEvent d'abord, puis GoPass et les autres)
-- À exécuter dans Supabase › SQL Editor, d'un seul bloc : à la moindre erreur, rien n'est appliqué.
-- Aucune donnée existante n'est modifiée ni supprimée. Relançable sans risque.
-- Sécurité : aucune de ces tables n'est lisible avec la clé publique. Tout passe par
-- le serveur, qui vérifie d'abord que la personne connectée a accès à CE partenaire.
-- ============================================================================
begin;

-- 1. Les plateformes partenaires. « source » = la colonne source des événements importés.
create table if not exists public.partenaires (
  id           uuid primary key default gen_random_uuid(),
  source       text not null unique check (source ~ '^[a-z0-9_-]{2,60}$'),
  nom          text not null check (length(btrim(nom)) between 1 and 120),
  site         text not null check (site ~ '^https://'),
  ouvert       boolean not null default false,   -- l'espace n'est visible du partenaire que si vrai
  pilote_debut date,
  pilote_fin   date,
  cree_le      timestamptz not null default now(),
  check (pilote_fin is null or pilote_debut is null or pilote_fin >= pilote_debut)
);

-- 2. Qui a accès : une adresse e-mail invitée par l'admin.
create table if not exists public.partenaires_acces (
  partenaire_id uuid not null references public.partenaires(id) on delete cascade,
  email         text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  invite_le     timestamptz not null default now(),
  premier_acces timestamptz,
  primary key (partenaire_id, email)
);
create index if not exists partenaires_acces_email_idx on public.partenaires_acces (email);

-- 3. Registre des retraits (preuve du délai de 48 h). Il garde le titre et les chiffres
--    même quand la fiche est effacée pour de bon, 90 jours après le retrait.
create table if not exists public.partenaires_retraits (
  id            uuid primary key default gen_random_uuid(),
  partenaire_id uuid not null references public.partenaires(id) on delete cascade,
  evenement_id  uuid references public.evenements(id) on delete set null,
  titre         text not null,
  motif         text check (motif is null or length(motif) <= 500),
  demande_par   text not null,
  demande_le    timestamptz not null default now(),
  retire_le     timestamptz,
  retabli_le    timestamptz,
  vues          integer not null default 0,
  clics         integer not null default 0
);
create index if not exists partenaires_retraits_partenaire_idx
  on public.partenaires_retraits (partenaire_id, demande_le desc);

alter table public.partenaires          enable row level security;
alter table public.partenaires_acces    enable row level security;
alter table public.partenaires_retraits enable row level security;
revoke all on public.partenaires, public.partenaires_acces, public.partenaires_retraits from anon, authenticated;
grant select, insert, update, delete
  on public.partenaires, public.partenaires_acces, public.partenaires_retraits to service_role;

-- 4. Vues et clics par événement depuis une date (null = depuis toujours). Totaux seulement.
create or replace function public.partenaire_evenements(p_source text, p_depuis timestamptz default null)
returns table (
  id uuid, titre text, ville text, date_debut date, ajoute_le timestamptz,
  etat text, vues bigint, clics bigint
)
language sql stable security definer set search_path = ''
as $$
  select e.id, e.titre, e.ville, e.date_debut::date, e.created_at,
    case
      when e.suppression_demandee or e.statut in ('retire', 'hors_ligne') then 'retire'
      when e.annule_at is not null then 'annule'
      when e.statut <> 'approuve' then 'en_attente'
      when coalesce(e.date_fin::date, e.date_debut::date) < current_date then 'passe'
      else 'en_ligne'
    end,
    (select count(*) from public.vues_evenements v
      where v.evenement_id = e.id and (p_depuis is null or v.created_at >= p_depuis)),
    (select count(*) from public.clics_sortants c
      where c.evenement_id = e.id and (p_depuis is null or c.created_at >= p_depuis))
  from public.evenements e
  where e.source = p_source
  order by e.date_debut desc nulls last;
$$;

-- 5. Vues et clics jour par jour, pour le graphique.
create or replace function public.partenaire_par_jour(p_source text, p_depuis timestamptz)
returns table (jour date, vues bigint, clics bigint)
language sql stable security definer set search_path = ''
as $$
  with ev as (select id from public.evenements where source = p_source),
  faits as (
    select (v.created_at at time zone 'UTC')::date as j, 1 as v, 0 as c
      from public.vues_evenements v join ev on ev.id = v.evenement_id where v.created_at >= p_depuis
    union all
    select (c.created_at at time zone 'UTC')::date, 0, 1
      from public.clics_sortants c join ev on ev.id = c.evenement_id where c.created_at >= p_depuis
  )
  select j, sum(v)::bigint, sum(c)::bigint from faits group by j order by j;
$$;

revoke all on function public.partenaire_evenements(text, timestamptz) from public, anon, authenticated;
revoke all on function public.partenaire_par_jour(text, timestamptz)   from public, anon, authenticated;
grant execute on function public.partenaire_evenements(text, timestamptz) to service_role;
grant execute on function public.partenaire_par_jour(text, timestamptz)   to service_role;

-- 6. MokiliEvent, espace fermé : tu l'ouvriras depuis Admin › Partenaires (GoPass s'ajoutera de là).
insert into public.partenaires (source, nom, site) values
  ('mokilievent', 'MokiliEvent', 'https://mokilievent.com')
on conflict (source) do nothing;

commit;

-- Contrôle (lecture seule) : les trois premières colonnes doivent afficher « false ».
select
  has_table_privilege('anon', 'public.partenaires_acces', 'select')          as anon_lit_acces,
  has_table_privilege('authenticated', 'public.partenaires_retraits', 'select') as membre_lit_retraits,
  has_function_privilege('authenticated', 'public.partenaire_evenements(text, timestamptz)', 'execute') as membre_lance_stats,
  (select count(*) from public.partenaires) as partenaires;

-- Retour arrière, si besoin :
-- drop function if exists public.partenaire_evenements(text, timestamptz), public.partenaire_par_jour(text, timestamptz);
-- drop table if exists public.partenaires_retraits, public.partenaires_acces, public.partenaires;
