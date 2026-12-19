-- Écran Réglages (19 déc. 2026) : garder l'apparence choisie (mode sombre, couleur, taille du texte, style)
-- dans le profil, pour la retrouver sur un autre appareil.
-- Facultatif : sans cette colonne, chaque appareil garde seul son apparence et l'app marche quand même.
alter table public.profiles
  add column if not exists preferences_apparence jsonb;

comment on column public.profiles.preferences_apparence is
  'Écran Réglages : {"sombre": bool|null, "accent": "brique|orange|or|terre|indigo", "taille": "petit|normal|grand|tresGrand", "style": "arrondi|doux|net"}';

-- Vérification
select column_name, data_type from information_schema.columns
where table_schema = 'public' and table_name = 'profiles' and column_name = 'preferences_apparence';
