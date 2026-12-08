-- =============================================================================
-- LIGÉYALMA — MIGRATION 2026-12-08
-- 1. Ajout de l'image unique (< 1,5 Mo) sur les Offres & Besoins (ServiceRequest.imageUrl)
-- 2. Passage du Plan Gratuit à 3 publications / mois (AppSettings.freeMaxPublications = 3)
-- =============================================================================

BEGIN;

ALTER TABLE public."ServiceRequest"
  ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;

ALTER TABLE public."AppSettings"
  ALTER COLUMN "freeMaxPublications" SET DEFAULT 3;

UPDATE public."AppSettings"
SET "freeMaxPublications" = 3
WHERE id = 'default' AND "freeMaxPublications" = 10;

COMMIT;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'ServiceRequest' AND column_name = 'imageUrl';

SELECT id, "freeMaxPublications" FROM public."AppSettings";
