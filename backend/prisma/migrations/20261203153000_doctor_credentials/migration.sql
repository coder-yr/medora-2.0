-- Clinic Edition P1-8: Doctor qualifications, registration number, and medical council
ALTER TABLE "doctor"
  ADD COLUMN IF NOT EXISTS "qualifications" VARCHAR(150),
  ADD COLUMN IF NOT EXISTS "registration_number" VARCHAR(80),
  ADD COLUMN IF NOT EXISTS "medical_council" VARCHAR(120);
