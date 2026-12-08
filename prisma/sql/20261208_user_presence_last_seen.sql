-- =============================================================================
-- LIGÉYALMA — MIGRATION 2026-12-08 (Présence en ligne temps réel)
-- Ajoute User.lastSeenAt pour distinguer :
--   - GPS activé sur la carte (isOnline = true -> GPS vert)
--   - Connexion active maintenant (lastSeenAt < 2 min -> point vert, sinon orange)
-- =============================================================================

BEGIN;

ALTER TABLE public."User"
  ADD COLUMN IF NOT EXISTS "lastSeenAt" TIMESTAMP(3);

COMMIT;

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'lastSeenAt';
