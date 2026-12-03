# Medora Clinic — P3 Ecosystem Architecture Notes (Deferred Roadmap)

This document captures the non-fabricated architecture specifications for Phase P3 capabilities so clinical operations never depend on unverified stubs:

1. **PWA & Spotty-Connectivity Resilience**:
   - Cache static application shell assets via service worker (vite-plugin-pwa) and keep Today’s OPD Queue read-only cached in IndexedDB for clinic power/internet dips.
   - Mutating clinical or billing writes require explicit synchronization conflict resolution against `branch_document_sequences` & `payment` advisory locks.

2. **Public Patient Appointment Request / Slot Booking**:
   - Can expose a rate-limited, CAPTCHA-protected public endpoint (`GET /public/clinics/:slug/slots`, `POST /public/clinics/:slug/appointment-requests`) scoped strictly by `organizationId` & `branchId`, never exposing existing patient demographics or medical records.

3. **ABDM (Ayushman Bharat Digital Mission) Integration**:
   - The Patient model includes optional `abhaAddress` (`abha_address`) ready for future M1/M2/M3 sandbox gateway credentials; Medora Clinic never claims ABDM certification or Aadhaar verification without active sandbox/production gateway keys.

4. **Clinic Data Portability**:
   - Organizations can export aggregate operational metrics via `/api/v1/analytics/export` (module-entitlement and RBAC checked), and full PostgreSQL tenant snapshots are recoverable via `docs/OPERATIONS-BACKUP-RESTORE.md`.
