-- 7 déc. 2026 (exécuté par Handgod, contrôle : 12 types) — catégories 11 et 12 absentes de la base :
-- la publication en « Droit / Juridique » ou « Loisir » échouait (evenements_event_type_id_fkey).
insert into public.event_types (id, nom, icone) values
  (11, 'Droit / Juridique', '⚖️'),
  (12, 'Loisir', '🎯')
on conflict (id) do nothing;
