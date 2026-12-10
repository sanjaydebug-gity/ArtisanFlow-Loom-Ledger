# ArtisanFlow REST API Contract (`/api/v1`)

Swagger UI served live at `http://localhost:5001/api/docs` (`GET /api/docs.json`).
Base Path: `/api/v1` (MSW when `VITE_API_MODE=mock`, Express + MongoDB Atlas when `VITE_API_MODE=live`).

## Standard Envelope
```json
{ "success": true, "data": {}, "meta": { "page": 1, "limit": 20, "total": 0 }, "error": null }
```
Error Envelope:
```json
{ "success": false, "data": null, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] } }
```
Error codes: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `2FA_REQUIRED`, `ACCOUNT_LOCKED`, `RATE_LIMITED`, `INSUFFICIENT_STOCK`, `APPROVAL_REQUIRED`, `INVALID_STATE_TRANSITION`, `IDEMPOTENCY_CONFLICT`, `SERVER_ERROR`.

## Contract Diff Report (Backend vs Frontend MSW Handlers)
1. **Health Endpoint Alias:** Added `GET /api/v1/system/health` returning `{ status, db: 'connected'|'disconnected', database, mode, timestamp }` alongside `GET /api/v1/health`.
2. **Money Precision & Serialization:** MongoDB stores all monetary columns as integer paise (`*Paise`), while API DTOs (`server/src/utils/dto.ts`) serialize back to rupee numbers matching the Phase 1 frontend contract with zero UI changes.
3. **Atomic GST Invoice Numbering:** Live backend issues gap-free `INV/{FY}/{seq}` numbers via MongoDB `counters` (`INV:2026-27`), matching the UI `invoiceNumber: string` contract.
4. **Demo Credentials Alignment:** Updated `apps/web/src/features/auth/AuthPages.tsx` quick-role cards to match the seeded `.demo` emails (`superadmin@artisanflow.demo`, `head.weaving@artisanflow.demo`, etc., password `Demo@1234`).
5. **Cluster Scope Isolation:** Non-`super_admin` users querying or mutating another cluster's `clusterId` receive `403 FORBIDDEN` (`clusterScope` middleware).

## Endpoints Summary
- **Auth (`/api/v1/auth`):** `POST /login`, `POST /otp/request`, `POST /otp/verify`, `POST /pin/login`, `POST /pin/reset/request`, `POST /pin/reset/confirm`, `POST /passkey/*`, `POST /2fa/setup`, `POST /2fa/verify`, `POST /2fa/recovery`, `POST /refresh` (rotation + reuse detection), `POST /logout`, `POST /logout-all`, `GET /me`, `GET /sessions`, `DELETE /sessions/:id`, `POST /password/forgot`, `POST /password/reset`, `POST /impersonate`, `POST /impersonate/stop`.
- **Clusters & Members:** `GET/PATCH /orgs`, `GET/POST /clusters`, `GET /clusters/:clusterId/map`, `GET /villages`, `GET /workshops`, `POST/GET /cluster-registrations`, `GET/POST /members`, `GET /members/:id`, `POST /members/:id/reveal` (`pii:reveal` + audit), `POST /members/:id/photo`, `GET /members/:id/earnings`, `GET /members/:id/attendance`, `GET /members/:id/id-card` (PDF), `GET /skills`.
- **Attendance & Work Logs:** `GET /attendance/live`, `GET /attendance/register`, `GET /attendance/heatmap/:memberId`, `GET /attendance/anomalies`, `POST /attendance/check-in` (Haversine geofence + duplicate selfie detection + 1/day check), `POST /attendance/check-out`, `GET /shifts`, `GET /holidays`, `GET/POST /leaves`, `GET /attendance/exceptions`, `GET/POST /work-logs`, `PATCH /work-logs/:id/approve`, `PATCH /work-logs/:id/reverse`, `POST /work-logs/bulk-approve`, `GET /piece-rates`, `GET /bonus-rules`, `GET /team-tasks`, `GET /work-logs/:id/disputes`.
- **Procurement, Inventory & Production:** `GET /suppliers`, `GET /rfqs`, `GET/POST /purchase-orders`, `POST /purchase-orders/:id/approve`, `GET /goods-receipts`, `GET /supplier-invoices`, `GET /procurement/suggestions`, `GET /materials`, `GET /materials/:id/lots`, `GET /stock/summary`, `GET/POST /stock-movements` (transactional + `INSUFFICIENT_STOCK`), `GET /warehouses`, `GET /cycle-counts`, `GET /reorder-rules`, `GET /workflows`, `GET /work-orders`, `GET /production/board`, `PATCH /work-orders/:id/stages/:stageId`, `GET /production/bottlenecks`, `GET /machines`, `GET /kiln-batches`, `GET /dye-batches`.
- **CRM, Catalog & Sales:** `GET/POST /customers`, `GET /leads`, `PATCH /leads/:id/stage`, `GET/POST /products`, `GET /products/:id`, `POST /products/:id/description/generate`, `GET /quotations`, `POST /quotations/:id/convert`, `GET/POST /orders`, `GET /orders/:id`, `POST /orders/:id/status` (state machine), `GET /invoices`, `GET /invoices/:id/pdf`, `POST /payments-received`, `GET /returns`.
- **Quality, Payroll & Finance:** `GET /quality-standards`, `GET/POST /inspections` (critical defect auto-rework + WO hold), `GET /defects`, `GET /rework-tickets`, `GET /feedback`, `GET /certificates/verify/:code`, `GET /certificates/:id/pdf`, `GET /pay-periods`, `GET /payroll/:periodId/lines`, `POST /pay-periods/:id/calculate`, `GET/POST /payment-runs`, `POST /payment-runs/:id/approve` (segregation of duties >₹50,000), `GET /wage-slips/:id/pdf`, `GET/POST /advances`, `GET /savings-accounts`, `GET /welfare-fund/entries`, `GET /tax/gst-summary`, `GET /cash-book`, `GET /reconciliations`, `GET /bank-statements`, `GET /expenses`, `GET /accounts/chart`, `POST /journal-entries` (debits=credits enforced).
- **Platform, AI, Portal, Sync:** `GET /system/health`, `GET /health`, `GET /version`, `GET /me/offline-manifest`, `POST /sync`, `GET /dashboards/:role`, `GET /impact/summary`, `GET /impact/export?format=xlsx|pdf`, `GET /ai/forecast/demand`, `PATCH /ai/anomalies/:id/feedback`, `POST /ai/assistant/chat`, `POST /ai/voice/parse`, `POST /ai/vision/defects`, `GET /buyer/catalog`, `GET /buyer/products/:slug`, `GET/POST /cart`, `POST /checkout`, `GET/POST /wishlist`, `POST /b2b-rfq`, `GET /trace/:code`, `GET /channels`, `GET /reviews`, `GET /dispatch-plans`, `GET /shipments`, `GET /training/courses`, `GET /announcements`, `GET /polls`, `GET /grievances`, `GET /notifications`, `PATCH /notifications/:id/read`, `POST /broadcasts`, `GET /users`, `GET /roles`, `PATCH /roles/:id`, `GET /audit-logs`, `GET/PUT /feature-flags`, `GET /help/articles`, `GET/POST /tickets`.
