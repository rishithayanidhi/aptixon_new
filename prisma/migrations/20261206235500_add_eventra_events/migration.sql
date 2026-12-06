CREATE TABLE "EventraEvent" (
    "id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "venue" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "EventraEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EventraEvent_startsAt_idx" ON "EventraEvent"("startsAt");
