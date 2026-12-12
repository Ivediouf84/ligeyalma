-- Add seenByAuthor column to ListingLike for real-time bell & Offres badge notifications
ALTER TABLE public."ListingLike"
  ADD COLUMN IF NOT EXISTS "seenByAuthor" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "ListingLike_seenByAuthor_idx"
  ON public."ListingLike"("seenByAuthor");
