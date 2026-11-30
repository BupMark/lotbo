-- FEAT-RELANCE-PREMIER-EVENEMENT-1 (30 nov. 2026)
-- profil_complet_le : premier jour où le cron voit le profil complet (point de départ J+3 / J+7)
-- relances_premier_evenement : une ligne par e-mail envoyé (j3, j7) → jamais de doublon

alter table organisations add column if not exists profil_complet_le timestamptz;

create table if not exists relances_premier_evenement (
  org_id         uuid not null references organisations(id) on delete cascade,
  etape          text not null check (etape in ('j3', 'j7')),
  envoye_le      timestamptz not null default now(),
  destinataires  integer not null default 0,
  primary key (org_id, etape)
);

alter table relances_premier_evenement enable row level security;

-- Contrôle
select exists (select 1 from information_schema.columns where table_name = 'organisations' and column_name = 'profil_complet_le') as colonne_ok,
       to_regclass('public.relances_premier_evenement') is not null as table_ok,
       (select relrowsecurity from pg_class where oid = 'public.relances_premier_evenement'::regclass) as rls_ok;
