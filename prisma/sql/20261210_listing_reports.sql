-- Create ListingReport table for reporting abusive offers/needs to Admin
CREATE TABLE IF NOT EXISTS public."ListingReport" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "reporterId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "details" TEXT NOT NULL DEFAULT '',
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ListingReport_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ListingReport_requestId_reporterId_key"
  ON public."ListingReport"("requestId", "reporterId");

CREATE INDEX IF NOT EXISTS "ListingReport_status_createdAt_idx"
  ON public."ListingReport"("status", "createdAt");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ListingReport_requestId_fkey') THEN
    ALTER TABLE public."ListingReport"
      ADD CONSTRAINT "ListingReport_requestId_fkey"
      FOREIGN KEY ("requestId") REFERENCES public."ServiceRequest"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ListingReport_reporterId_fkey') THEN
    ALTER TABLE public."ListingReport"
      ADD CONSTRAINT "ListingReport_reporterId_fkey"
      FOREIGN KEY ("reporterId") REFERENCES public."User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE public."ListingReport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."ListingReport" FROM anon, authenticated;
