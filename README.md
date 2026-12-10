# ArtisanFlow — Full-Stack ERP for Village Artisan Clusters

Monorepo containing:
- `apps/web/` — React 18 + Vite + TypeScript frontend ("Loom & Ledger" UI, PWA offline queue, 11 locales + Urdu RTL, MSW mock mode & Live API mode)
- `server/` — Node.js + Express + TypeScript + Mongoose 8 REST API (`/api/v1`, Swagger `/api/docs`, Socket.IO, cron jobs)
- `ai-service/` — Python FastAPI heuristic AI microservice (port `8000`)

---

## 1. MongoDB Atlas Setup
1. Create a free M0 (or dedicated) cluster in **MongoDB Atlas**.
2. Create a database user with **`readWrite` permissions scoped only to the `artisanflow` database** (do not grant Atlas Admin).
3. Under **Network Access**, add your current IP address. *(For multi-machine development you may temporarily add `0.0.0.0/0`, but remove it before production).*
4. Copy the connection string (`mongodb+srv://...`) and configure `server/.env` (copy from `server/.env.example`):
   ```env
   MONGODB_URI=mongodb+srv://<DB_USER>:<DB_PASSWORD>@<CLUSTER_HOST>/artisanflow?retryWrites=true&w=majority&appName=artisanflow
   MONGODB_DB_NAME=artisanflow
   ```
   *(URL-encode any special characters like `@`, `#`, `:` in `<DB_PASSWORD>`.)*

---

## 2. Environment Files
- `server/.env` (git-ignored): copy `server/.env.example` and set `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (64+ chars in prod).
- `apps/web/.env.local` (git-ignored): already configured for live backend:
  ```env
  VITE_API_MODE=live
  VITE_API_BASE_URL=http://localhost:5001/api/v1
  VITE_DEFAULT_LOCALE=en
  ```
  *(To switch back to standalone MSW mock mode without running Express/Atlas, set `VITE_API_MODE=mock` in `apps/web/.env.local` or remove `.env.local`.)*

---

## 3. Running Locally

### Seed MongoDB Atlas (one-time, idempotent)
```powershell
npm run seed
```
To wipe and reseed `artisanflow` in development:
```powershell
npm --prefix server run seed -- --reset --confirm
```
*(Refuses to run `--reset` when `NODE_ENV=production`.)*

### Verify Atlas Read Connectivity (no writes)
```powershell
npm run smoke:atlas
```

### Start Backend & Frontend
Terminal 1 (Express API on `:5001`, Swagger UI at `http://localhost:5001/api/docs`):
```powershell
npm run dev:server
```
Terminal 2 (Vite Frontend on `:5173`):
```powershell
npm run dev:web
```
Optional Terminal 3 (Python FastAPI AI Service on `:8000` — Express falls back gracefully if stopped):
```powershell
pip install -r ai-service/requirements.txt
npm run dev:ai
```

---

## 4. Seeded Development Credentials
**Password for all staff/buyer/auditor accounts:** `Demo@1234`
- `superadmin@artisanflow.demo` (Super Admin — all clusters)
- `head.weaving@artisanflow.demo` (Cluster Head — `CL-01` Weaving)
- `head.pottery@artisanflow.demo` (Cluster Head — `CL-02` Terracotta)
- `sales@artisanflow.demo`, `procurement@artisanflow.demo`, `supervisor@artisanflow.demo`, `qc@artisanflow.demo`, `accounts@artisanflow.demo`, `auditor@artisanflow.demo`, `buyer@artisanflow.demo`
- **Artisan Quick PIN logins:** mobiles `9876543210` .. `9876543219`, PIN `1357` (dev OTP is logged to server console).

---

## 5. Testing
```powershell
npm run test:server   # Backend unit + Supertest + mongodb-memory-server integration
npm run test:web      # Frontend Vitest + RTL + MSW + offline queue + axe-core
npm run build         # Full TypeScript + Vite production build
```

---

## 6. Troubleshooting
- **`MONGODB_URI is missing or still contains placeholders`**: Edit `server/.env` and replace `<DB_USER>`, `<DB_PASSWORD>`, and `<CLUSTER_HOST>`.
- **Atlas `ServerSelectionTimeoutError` / IP Allowlist**: Ensure your current public IP is allowlisted in Atlas Network Access and port `27017` outbound is open.
- **URI Authentication Failed**: Verify the DB user has `readWrite` on `artisanflow` and special characters in the password are percent-encoded (`%40` for `@`, etc.).
- **CORS / Cookies not sticking on localhost**: Access the frontend at `http://localhost:5173` (matching `CLIENT_ORIGIN=http://localhost:5173` in `server/.env`), not `127.0.0.1:5173`.
