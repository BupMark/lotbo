-- 29 nov. 2026 — Point focal de l'image d'un événement (0 à 100 %, 50/50 = centre)
ALTER TABLE public.evenements
  ADD COLUMN IF NOT EXISTS image_focus_x smallint NOT NULL DEFAULT 50
    CHECK (image_focus_x BETWEEN 0 AND 100),
  ADD COLUMN IF NOT EXISTS image_focus_y smallint NOT NULL DEFAULT 50
    CHECK (image_focus_y BETWEEN 0 AND 100);

-- Vérification
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'evenements' AND column_name LIKE 'image_focus_%';
