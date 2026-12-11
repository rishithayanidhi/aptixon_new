ALTER TABLE "ContactSubmission"
ADD COLUMN "enquiryType" VARCHAR(50),
ADD COLUMN "requestKey" UUID;

CREATE UNIQUE INDEX "ContactSubmission_requestKey_key"
ON "ContactSubmission"("requestKey");
