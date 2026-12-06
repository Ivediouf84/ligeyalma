-- =============================================================================
-- LIGÉYALMA — MIGRATION 2026-12-06 (Blocage & Signalement en messagerie)
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public."UserBlock" (
  "id"        TEXT NOT NULL,
  "blockerId" TEXT NOT NULL,
  "blockedId" TEXT NOT NULL,
  "reason"    TEXT NOT NULL,
  "details"   TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserBlock_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "UserBlock_blockerId_fkey"
    FOREIGN KEY ("blockerId") REFERENCES public."User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "UserBlock_blockedId_fkey"
    FOREIGN KEY ("blockedId") REFERENCES public."User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "UserBlock_blockerId_blockedId_key"
  ON public."UserBlock"("blockerId", "blockedId");

CREATE INDEX IF NOT EXISTS "UserBlock_blockedId_idx"
  ON public."UserBlock"("blockedId");

ALTER TABLE public."UserBlock" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."UserBlock" FROM anon, authenticated;

COMMIT;

SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
