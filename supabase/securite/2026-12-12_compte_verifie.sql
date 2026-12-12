-- 12 déc. 2026 — Coche « compte vérifié » des membres (construite, pas encore publiée).
-- Décision du fondateur : réservée au futur plan payant. En attendant, l'interrupteur
-- « compte_verifie » reste fermé : le public ne voit nulle part la coche, seulement la ligne
-- « Compte vérifié · Bientôt disponible » dans Profil › Paramètres › Compte.
-- La coche ne s'attribue que par un admin LOTBO, depuis l'admin (route serveur, clé service).

-- 1. Colonnes ---------------------------------------------------------------------------------
alter table public.profiles add column if not exists verifie boolean not null default false;
alter table public.profiles add column if not exists verifie_le timestamptz;
alter table public.profiles add column if not exists verifie_par uuid references auth.users(id) on delete set null;

-- 2. Protection : personne ne peut se vérifier soi-même depuis le navigateur -------------------
create or replace function public.proteger_compte_verifie()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.verifie or new.verifie_le is not null or new.verifie_par is not null then
        raise exception 'verifie : modification réservée au serveur';
      end if;
    elsif new.verifie is distinct from old.verifie
       or new.verifie_le is distinct from old.verifie_le
       or new.verifie_par is distinct from old.verifie_par then
      raise exception 'verifie : modification réservée au serveur';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_compte_verifie on public.profiles;
create trigger proteger_compte_verifie
  before insert or update on public.profiles
  for each row execute function public.proteger_compte_verifie();

-- 3. Interrupteur, fermé ----------------------------------------------------------------------
insert into public.fonctionnalites (cle, active, description) values
  ('compte_verifie', false, 'Coche « compte vérifié » des membres (réservée au futur plan payant)')
on conflict (cle) do nothing;

-- Contrôle
select column_name, data_type, column_default from information_schema.columns
 where table_schema = 'public' and table_name = 'profiles' and column_name in ('verifie', 'verifie_le', 'verifie_par');
select cle, active from public.fonctionnalites order by cle;
