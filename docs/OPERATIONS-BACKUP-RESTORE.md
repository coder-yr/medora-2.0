# Medora Clinic — Production Backup, Restore & Ops Runbook

## 1. Environment & Timezone Requirements
- **Application Timezone**: `TZ=Asia/Kolkata` MUST be configured on PostgreSQL and NestJS containers (`infra/docker-compose.yml` enforces both).
- **Secrets**: Never store live secrets in Git. Provision `DATABASE_URL`, `JWT_SECRET`, and `REFRESH_TOKEN_SECRET` via environment variables or secret manager.

## 2. Automated Daily PostgreSQL Backups (`pg_dump`)
Run daily at `02:00 IST` (cron on host or backup container):

```bash
#!/usr/bin/env bash
set -euo pipefail

BACKUP_DIR="/var/backups/medora"
TIMESTAMP="$(TZ=Asia/Kolkata date +%Y%m%d_%H%M%S)"
FILENAME="medora_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

# Dump consistent snapshot compressed with gzip
docker exec medora-postgres pg_dump \
  -U "${POSTGRES_USER:-medora}" \
  -d "${POSTGRES_DB:-medora}" \
  --no-owner --no-acl | gzip > "${BACKUP_DIR}/${FILENAME}"

# Retain last 14 daily backups locally; sync to offsite object storage (e.g., encrypted S3/B2 bucket)
find "$BACKUP_DIR" -name "medora_*.sql.gz" -type f -mtime +14 -delete
```

- **Offsite Rule**: Copy encrypted daily dumps (e.g. `rclone` / `aws s3 cp --sse AES256`) off the clinic machine/VPS immediately after creation.

## 3. Quarterly / Pre-Upgrade Restore Verification Drill
Never trust an untested backup. Verify against a disposable staging PostgreSQL instance:

```bash
# 1. Create staging database (do NOT run against production DB!)
createdb -U medora medora_restore_verify

# 2. Restore compressed dump
gunzip -c /var/backups/medora/medora_YYYYMMDD_HHMMSS.sql.gz | psql -U medora -d medora_restore_verify

# 3. Sanity-check core clinic tables
psql -U medora -d medora_restore_verify -c "SELECT edition, COUNT(*) FROM organization GROUP BY edition;"
psql -U medora -d medora_restore_verify -c "SELECT COUNT(*) AS patients FROM patient; SELECT COUNT(*) AS invoices FROM payment;"
```

## 4. Schema Migration Safety Rules
1. Always take a fresh pre-migration backup (`pg_dump`) before running `npx prisma migrate deploy`.
2. Only run additive migrations in production (`ADD COLUMN IF NOT EXISTS ... NULL` / non-blocking indexes). Never run `prisma migrate reset` or `prisma db push --force-reset` against production data.
