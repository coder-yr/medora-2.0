-- Clinic Edition P0: India mobile normalization, optional ABHA address, and UPI reference support
ALTER TABLE "patient"
  ADD COLUMN IF NOT EXISTS "normalized_phone" VARCHAR(30),
  ADD COLUMN IF NOT EXISTS "abha_address" VARCHAR(120);

CREATE INDEX IF NOT EXISTS "patient_normalized_phone_idx"
  ON "patient"("normalized_phone");

-- Safe idempotent backfill of normalized_phone for existing patient records
UPDATE "patient"
SET "normalized_phone" = CASE
  WHEN LENGTH(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g')) = 12
    AND LEFT(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 2) = '91'
    AND SUBSTRING(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 3, 1) IN ('6','7','8','9')
    THEN SUBSTRING(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 3)
  WHEN LENGTH(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g')) = 11
    AND LEFT(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 1) = '0'
    AND SUBSTRING(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 2, 1) IN ('6','7','8','9')
    THEN SUBSTRING(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 2)
  WHEN NULLIF(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), '') IS NOT NULL
    THEN LEFT(REGEXP_REPLACE(COALESCE("phone", ''), '[^0-9]', '', 'g'), 30)
  ELSE NULL
END
WHERE "normalized_phone" IS NULL AND "phone" IS NOT NULL;

ALTER TABLE "invoice_payment"
  ADD COLUMN IF NOT EXISTS "upi_reference" VARCHAR(120);
