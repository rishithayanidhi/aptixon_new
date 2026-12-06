CREATE TABLE "SportsEvent" (
    "id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "sport" VARCHAR(80) NOT NULL,
    "playersPerTeam" INTEGER NOT NULL,
    "ageCategory" VARCHAR(80) NOT NULL,
    "state" VARCHAR(100) NOT NULL,
    "gameArea" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMPTZ(3) NOT NULL,
    "endsAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "SportsEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "SportsRegistration" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "fullName" VARCHAR(150) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "phone" VARCHAR(30) NOT NULL,
    "teamName" VARCHAR(150),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SportsRegistration_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SportsEvent_startsAt_idx" ON "SportsEvent"("startsAt");
CREATE INDEX "SportsEvent_published_startsAt_idx" ON "SportsEvent"("published", "startsAt");
CREATE UNIQUE INDEX "SportsRegistration_eventId_email_key" ON "SportsRegistration"("eventId", "email");
CREATE INDEX "SportsRegistration_eventId_createdAt_idx" ON "SportsRegistration"("eventId", "createdAt");

ALTER TABLE "SportsRegistration"
ADD CONSTRAINT "SportsRegistration_eventId_fkey"
FOREIGN KEY ("eventId") REFERENCES "SportsEvent"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
