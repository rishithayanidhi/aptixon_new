ALTER TABLE "EventraEvent"
ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "EventraEvent_published_startsAt_idx"
ON "EventraEvent"("published", "startsAt");
