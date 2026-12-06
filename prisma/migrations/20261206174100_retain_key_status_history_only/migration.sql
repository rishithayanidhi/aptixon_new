DELETE FROM "WebsiteRequirementStatusHistory"
WHERE COALESCE("fromStatus", '') <> 'CANCELLED'
  AND "toStatus" NOT IN ('CANCELLED', 'COMPLETED');
