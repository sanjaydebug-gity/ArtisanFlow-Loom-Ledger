# ArtisanFlow — Architecture & Engineering Decisions (`DECISIONS.md`)

## Phase 1: Frontend Decisions
- **Workspace Root -> Monorepo Restructuring (Phase 2):** Initially scaffolded at repository root; restructured cleanly into `apps/web/` (React + Vite), `server/` (Express + Mongoose), and `ai-service/` (FastAPI) with root orchestrator scripts in `package.json`.
- **Loom & Ledger Design System:** Tokenized light/dark/high-contrast/large-text themes in `apps/web/src/design-system/tokens.css`.
- **11 Locales & Urdu RTL:** Lazy-loaded JSON bundles in `apps/web/public/locales/<lang>/common.json` with automatic `dir="rtl"` for Urdu (`ur`).
- **Storybook:** `.storybook/` and `DesignSystem.stories.tsx` included; Storybook packages are optional dev dependencies.

## Phase 2: Backend, MongoDB Atlas & Live Integration Decisions

### 1. Integer Paise Storage vs Frontend Rupee DTOs
- **Decision:** All money columns in MongoDB are stored strictly as integer paise (`*Paise` fields) to prevent floating-point drift. DTO serializers (`server/src/utils/dto.ts`) convert paise to exact 2-decimal rupee numbers at the HTTP boundary so `apps/web` switches between `mock` and `live` without any UI changes.

### 2. MongoDB Indexes & Rationale (`server/src/db/indexes.ts`)
- `members`: `{ clusterId: 1, status: 1 }` for cluster-scoped directory filters; `{ phone: 1 }` unique sparse for OTP/PIN lookups; text index `{ name: 'text' }` with `default_language: 'none'` so Indic script names are not mangled by English stemming.
- `orders`: `{ clusterId: 1, status: 1, dueDate: 1 }` for pipeline & due-date risk sorting; `{ orderNumber: 1 }` unique.
- `invoices`: `{ financialYear: 1, invoiceNumber: 1 }` unique to enforce gap-free FY invoice numbering alongside atomic `counters`.
- `workLogs`: `{ clusterId: 1, memberId: 1, workDate: 1 }` and `{ approvalStatus: 1, workDate: -1 }` for supervisor approval queues and payroll runs.
- `attendanceRecords`: `{ memberId: 1, date: 1 }` unique (enforces max 1 check-in per artisan per day); `{ clusterId: 1, date: 1 }` for live floor view.
- `stockItems` & `stockMovements`: `{ materialId: 1, locationId: 1, lotId: 1 }` unique for lot balances; `{ materialId: 1, createdAt: -1 }` and `{ lotId: 1 }` for traceability & ledger audits.
- `auditLogs`: `{ entityType: 1, entityId: 1, createdAt: -1 }` and `{ actorId: 1, createdAt: -1 }` for immutable compliance queries (no TTL auto-delete).
- `sessions`: `{ refreshTokenHash: 1 }` unique for fast rotation lookup; `{ expiresAt: 1 }` TTL index for automatic cleanup.
- `idempotencyKeys`: `{ key: 1, userId: 1 }` unique + `{ createdAt: 1 }` 24h TTL index for safe POST replay.
- `notifications`: `{ userId: 1, readAt: 1, createdAt: -1 }` for unread badge & inbox queries.

### 3. Cluster Isolation Policy (`clusterScope`)
- Non-`super_admin` cluster roles (`cluster_head`, `production_supervisor`, `artisan`, etc.) attempting to query or mutate an explicit `clusterId` outside their `user.clusterIds` receive `403 FORBIDDEN`. Unfiltered queries automatically scope to `{ clusterId: { $in: user.clusterIds } }`.

### 4. Transaction Strategy (`runInTransaction`)
- Multi-document mutations (order + work order + atomic invoice creation, invoice payment allocation, stock movement + balance update, payment run approval, critical defect rework creation) run inside Mongoose `session.withTransaction(...)` on Atlas replica sets and gracefully fall back to direct execution on standalone `mongod` instances.

### 5. AI Gateway Graceful Degradation
- `server/src/services/ai.client.ts` calls FastAPI `ai-service/` (`AI_SERVICE_URL`, 2.5s timeout). If the Python service is offline, the Node gateway returns deterministic fallback responses marked with `aiAvailable: false`.

### 6. Verification Log
- **Backend Unit & Integration Suite (`npm run test:server`):** Verified against `mongodb-memory-server` (`artisanflow_test`):
  - `tests/unit.test.ts` (4 tests): paise rounding, GST split, payroll deduction carry-forward, Haversine geofence & Indian FY.
  - `tests/integration.test.ts` (6 tests): seed idempotency + `verifySeedConsistency()`, `/system/health`, cookie auth + `CL-02` vs `CL-01` 403 isolation + refresh token reuse family revocation, OTP verify + PIN 5-attempt lockout (`423`), `Idempotency-Key` replay + order state machine + payment allocation + `INSUFFICIENT_STOCK` (`409`), segregation of duties on payment run > ₹50,000 (`403` self-approve, `200` second approver) + offline `/sync` conflict detection.
- **Atlas Connection & Live `npm run seed` / `npm run smoke:atlas`:** Verified live against MongoDB Atlas (`ac-w4y8exh-shard-00-00.j8lxqxw.mongodb.net/isai`):
  - `npm run seed` ensured indexes across 164 Mongoose models, verified seed idempotency (`skipped: true` on re-run), and confirmed counts (`3` clusters, `12` villages, `15` workshops, `20` users, `120` members, `40` customers, `25` suppliers, `40` materials, `60` products, `405` orders, `200` invoices, `120` work orders, `1,560` work logs, `305` inspections, `205` defects, `3` pay periods, `2` payment runs).
  - `npm run smoke:atlas` returned `OK (AF-2026-0001: In Production)`.
  - Live Express verification against Atlas passed: `GET /api/v1/system/health` (`connected / isai`), cookie login & `GET /api/v1/auth/me` (`head.weaving@artisanflow.demo`), `clusterScope` enforcement (`head.pottery@artisanflow.demo` → `403` on `CL-01`), and `Idempotency-Key` replay (`AF-2026-0406`).
