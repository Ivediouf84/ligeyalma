-- =============================================================================
-- LIGÉYALMA — SCRIPT DE RETOUR ARRIÈRE (ROLLBACK) RLS SUPABASE
-- À utiliser UNIQUEMENT en cas d'incident imprévu après exécution de
-- supabase_rls_hardening.sql.
-- =============================================================================

BEGIN;

ALTER TABLE public."User"             DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."TalentProfile"    DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."RecruiterProfile" DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."ServiceRequest"   DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."Proposal"         DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."Message"          DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."Review"           DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."Favorite"         DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."Payment"          DISABLE ROW LEVEL SECURITY;
ALTER TABLE public."AppSettings"      DISABLE ROW LEVEL SECURITY;

COMMIT;
