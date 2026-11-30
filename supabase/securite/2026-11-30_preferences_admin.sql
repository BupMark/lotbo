-- 30 nov. 2026 — Admin › Paramètres admin : préférences propres à chaque admin
-- Une ligne par admin ; chacun ne lit et ne modifie que la sienne.

begin;

create table if not exists public.preferences_admin (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  preferences jsonb not null default '{}'::jsonb,
  maj         timestamptz not null default now()
);

alter table public.preferences_admin enable row level security;
revoke all on public.preferences_admin from anon;

drop policy if exists preferences_admin_lecture on public.preferences_admin;
create policy preferences_admin_lecture on public.preferences_admin
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists preferences_admin_ajout on public.preferences_admin;
create policy preferences_admin_ajout on public.preferences_admin
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role in ('admin', 'admin_enqueteur'))
  );

drop policy if exists preferences_admin_maj on public.preferences_admin;
create policy preferences_admin_maj on public.preferences_admin
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

commit;

-- Vérification : doit renvoyer table_ok = true et 3 politiques
select to_regclass('public.preferences_admin') is not null as table_ok,
       (select count(*) from pg_policies where tablename = 'preferences_admin') as politiques;
