-- =============================================================================
-- LIGÉYALMA — MIGRATION 2026-12-06
-- 1. Séparation Offres & Besoins (`ServiceRequest.kind` : 'BESOIN' | 'OFFRE')
-- 2. Codes gratuits de réinitialisation de mot de passe (`PasswordResetCode`)
-- 3. Durcissement RLS + révocation PostgREST (0 warning Security Advisor)
-- =============================================================================

BEGIN;

ALTER TABLE public."ServiceRequest"
  ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'BESOIN';

CREATE TABLE IF NOT EXISTS public."PasswordResetCode" (
  "id"        TEXT NOT NULL,
  "userId"    TEXT NOT NULL,
  "phone"     TEXT NOT NULL,
  "code"      TEXT NOT NULL,
  "attempts"  INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "usedAt"    TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PasswordResetCode_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PasswordResetCode_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES public."User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "PasswordResetCode_userId_createdAt_idx"
  ON public."PasswordResetCode"("userId", "createdAt");

CREATE INDEX IF NOT EXISTS "PasswordResetCode_phone_createdAt_idx"
  ON public."PasswordResetCode"("phone", "createdAt");

ALTER TABLE public."PasswordResetCode" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PasswordResetCode" FROM anon, authenticated;

COMMIT;

-- Vérification rapide :
SELECT column_name, data_type, column_default
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'ServiceRequest' AND column_name = 'kind';

SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
