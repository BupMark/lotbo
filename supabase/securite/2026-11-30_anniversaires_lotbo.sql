-- Anniversaire LOTBO (ancienneté du membre) : une ligne par palier atteint.
-- Paliers : 1_mois, 3_mois, 6_mois, 1_an, 2_ans, puis chaque année (3_ans, 4_ans…).
-- stats : photo des chiffres du membre le jour du palier (la carte partagée ne bouge plus).
-- Accès : uniquement par le serveur (clé service) — RLS activée, aucune politique.

create table if not exists anniversaires_lotbo (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade,
  palier           text not null,
  atteint_le       date not null,
  langue           text not null default 'fr',
  stats            jsonb not null default '{}'::jsonb,
  vu_le            timestamptz,
  partages         integer not null default 0,
  email_envoye_le  timestamptz,
  created_at       timestamptz not null default now(),
  unique (user_id, palier)
);

create index if not exists anniversaires_lotbo_user_idx on anniversaires_lotbo (user_id, created_at desc);

alter table anniversaires_lotbo enable row level security;

-- Contrôle
select to_regclass('public.anniversaires_lotbo') is not null as table_ok,
       (select relrowsecurity from pg_class where oid = 'public.anniversaires_lotbo'::regclass) as rls_ok;
