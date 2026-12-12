-- Create UserReport table for reporting user profiles from /utilisateurs/[id]
CREATE TABLE IF NOT EXISTS public."UserReport" (
  "id" TEXT NOT NULL,
  "reportedUserId" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "details" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "UserReport_reportedUserId_reporterId_key"
  ON public."UserReport"("reportedUserId", "reporterId");

CREATE INDEX IF NOT EXISTS "UserReport_status_createdAt_idx"
  ON public."UserReport"("status", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserReport_reportedUserId_fkey') THEN
    ALTER TABLE public."UserReport"
      ADD CONSTRAINT "UserReport_reportedUserId_fkey"
      FOREIGN KEY ("reportedUserId") REFERENCES public."User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'UserReport_reporterId_fkey') THEN
    ALTER TABLE public."UserReport"
      ADD CONSTRAINT "UserReport_reporterId_fkey"
      FOREIGN KEY ("reporterId") REFERENCES public."User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE public."UserReport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."UserReport" FROM anon, authenticated;
