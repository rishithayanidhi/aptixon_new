ALTER TABLE "WebsiteRequirement"
ADD COLUMN "estimatedCompletionDate" DATE;

UPDATE "WebsiteRequirement"
SET "estimatedCompletionDate" = ("createdAt" + INTERVAL '5 days')::date;

CREATE TABLE "WebsiteRequirementStatusHistory" (
    "id" UUID NOT NULL,
    "requirementId" UUID NOT NULL,
    "fromStatus" VARCHAR(30),
    "toStatus" VARCHAR(30) NOT NULL,
    "reason" TEXT,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "changedById" UUID,

    CONSTRAINT "WebsiteRequirementStatusHistory_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "WebsiteRequirementStatusHistory_requirementId_fkey"
        FOREIGN KEY ("requirementId") REFERENCES "WebsiteRequirement"("id")
        ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WebsiteRequirementStatusHistory_changedById_fkey"
        FOREIGN KEY ("changedById") REFERENCES "User"("id")
        ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "WebsiteRequirementStatusHistory_requirementId_changedAt_idx"
ON "WebsiteRequirementStatusHistory"("requirementId", "changedAt");

CREATE INDEX "WebsiteRequirementStatusHistory_changedById_idx"
ON "WebsiteRequirementStatusHistory"("changedById");
