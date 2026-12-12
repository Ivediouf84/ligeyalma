-- =============================================================================
-- LIGÉYALMA — SCRIPT DE DURCISSEMENT SUPABASE (RLS + RÉVOCATION POSTGREST)
-- À exécuter dans Supabase SQL Editor UNIQUEMENT après sauvegarde préalable
-- et validation explicite du propriétaire.
--
-- EFFET :
--   1. Active Row Level Security (Default Deny) sur les 10 tables du schéma public.
--   2. Révoque l'accès direct PostgREST aux rôles publics `anon` et `authenticated`.
--   3. N'affecte PAS Next.js / Prisma (qui se connecte côté serveur via `postgres`).
-- =============================================================================

BEGIN;

-- 1. Activer RLS sur toutes les tables applicatives exposées dans `public`
ALTER TABLE public."User"             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."TalentProfile"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."RecruiterProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ServiceRequest"   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Proposal"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Message"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Review"           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Favorite"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."Payment"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."AppSettings"      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PasswordResetCode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."UserBlock"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PushSubscription"  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ListingReport"     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ListingLike"       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."UserReport"        ENABLE ROW LEVEL SECURITY;

-- 2. Défense en profondeur : révoquer les droits PostgREST des rôles publics
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public FROM anon, authenticated;

-- 3. Empêcher les futures tables créées par Prisma d'être exposées par défaut
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

COMMIT;

-- Vérification immédiate (toutes les lignes doivent afficher rowsecurity = true) :
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;
