-- Create ListingLike table for liking Offers & Needs on /offres
CREATE TABLE IF NOT EXISTS public."ListingLike" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ListingLike_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ListingLike_requestId_userId_key"
  ON public."ListingLike"("requestId", "userId");

CREATE INDEX IF NOT EXISTS "ListingLike_requestId_idx"
  ON public."ListingLike"("requestId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ListingLike_requestId_fkey') THEN
    ALTER TABLE public."ListingLike"
      ADD CONSTRAINT "ListingLike_requestId_fkey"
      FOREIGN KEY ("requestId") REFERENCES public."ServiceRequest"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ListingLike_userId_fkey') THEN
    ALTER TABLE public."ListingLike"
      ADD CONSTRAINT "ListingLike_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES public."User"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE public."ListingLike" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public."ListingLike" FROM anon, authenticated;
