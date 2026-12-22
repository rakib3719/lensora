# Lensora — Project Progress & Foundation Baseline

Last updated: 2026-12-22 (Asia/Dhaka)

## 1. Repository & Workspace Baseline

- **Git topology:** Single repository rooted at `/home/rakib/Projects/lensora` on branch `main` (tracking `origin/main`), containing two independent Node/TypeScript applications (`backend/` and `frontend/`) with separate `package.json`, `package-lock.json`, and `tsconfig.json` files.
- **Pre-existing local change preserved:** `backend/package-lock.json` (`"zilkywipesbackend"` → `"lensora-backend"` package name alignment).
- **Runtime:** Node.js `v24.14.1`.

### Backend (`backend/`)

- **Manifest & Lockfile:** `lensora-backend@1.0.0` (`package.json`, `package-lock.json`), CommonJS (`"type": "commonjs"`).
- **Core Stack:** Express `5.2.1`, TypeScript `6.0.3`, Prisma `7.8.0` (`@prisma/client` + `@prisma/adapter-pg` + `pg` `8.20.0`), Zod `4.4.2`, Winston `3.19.0`, Jest `30.4.2` + Supertest `7.2.2`, ESLint `10.3.0`, Prettier `3.8.3`.
- **TypeScript Settings:**
  - `tsconfig.json`: `target: ES2022`, `module: Node16`, `moduleResolution: Node16`, `strict: true`, `noImplicitReturns: true`, `isolatedModules: true`, compiles `src/**/*.ts` → `dist/`.
  - `tsconfig.typecheck.json`: extends `tsconfig.json` with `noEmit: true` across `src/**/*.ts`, `scripts/**/*.ts`, `prisma/**/*.ts`, and `prisma.config.ts`.
- **Prisma Configuration, Schema & Client:**
  - `prisma.config.ts`: uses `prisma/schema.prisma`, `prisma/migrations`, seed `tsx prisma/seed.ts`, and `datasource.url = env.DIRECT_URL ?? env.DATABASE_URL`.
  - `prisma/schema.prisma`: PostgreSQL datasource, `prisma-client-js` generator, **21 models** and **8 enums**, all timestamps `@db.Timestamptz(6)` (UTC), all money fields integer minor units (`Int`) with explicit `currency` (`BDT` default).
  - Generated client verified in `backend/node_modules/.prisma/client` matching Lensora models (`User`, `Booking`, etc.).
  - Migrations: `1` migration (`20261222112238_init`). `npm run db:status` confirms Neon database schema is up to date (`21` application tables exist).
- **Typed Configuration Layer:**
  - `backend/.env.example`: documents all Phase 01 and future-phase variables without secrets.
  - `backend/src/app/config/env-schema.ts`: Zod schema with blank-to-undefined normalization, strict `postgres://` / `postgresql://` URL validation, `validateEnv` (full), and `validateDbEnv` (DB-only).
  - `backend/src/app/config/env.ts` & `backend/src/app/config/index.ts`: loads `.env` once, exports readonly `AppConfig`, and exposes lazy feature guards (`requireDatabaseUrl`, `requireJwtConfig`, `requireStripeConfig`, `requireEmailConfig`).
- **API Version, Health & Error Conventions:**
  - API prefix: `/api/v1` (`backend/src/app/constants/index.ts`), `GET /api/v1` returns service descriptor (`v1`, `Asia/Dhaka`, `BDT`).
  - Liveness: `GET /health` → `200` with `{ success: true, message, data: { status: "ok", environment, uptime, timestamp } }` (no DB dependency).
  - Readiness: `GET /health/ready` → executes `SELECT 1` via Prisma (`checkDatabaseConnection()`); returns `200` (`status: "ready"`, `database: "connected"`, `latencyMs`) or `503` (`status: "not_ready"`, `database: "disconnected"`, `reason`).
  - Response envelope (`sendResponse.ts`): `{ success, message, meta?, data }`.
  - Error envelope (`globalErrorHandler.ts`): `{ success: false, message, errorSources: [{ path, message }], stack? }` handling `ZodError` (400), malformed JSON `SyntaxError` (400), `AppError` (custom status), Prisma `P2002` (409) / `P2025` (404), and safe redacted 500 fallback.

### Frontend (`frontend/`)

- **Manifest & Lockfile:** `frontend-template@0.1.0` (`package.json`, `package-lock.json`).
- **Core Stack:** Next.js `16.2.10` (App Router, Turbopack), React `19.2.4`, TypeScript `5`, Tailwind CSS `4`, TanStack Query `5.101.2`, TanStack Table `8.21.3`, React Hook Form `7.82.0`, Zod `4.4.3`, Axios `1.18.1`, Zustand `5.0.14`, Shadcn UI, Sonner, Vitest `4.1.10` + Testing Library.
- **TypeScript Settings:** `tsconfig.json` (`strict: true`, `moduleResolution: bundler`, `noEmit: true`, `@/*` path alias).
- **API Client & Env:** `services/api-client.ts` (Axios) defaults to `NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'`; `.env.example` and `env.example` both specify `http://localhost:5000/api/v1`.
- **Current State:** Starter template UI (`/`, `/login`, `/register`, `/forgot-password`, `/dashboard`, `/dashboard/users` with mock users); Lensora marketplace routes and auth integration are not implemented yet.

---

## 2. Foundation Defects Found & Fixed

1. **Node.js 20+ Happy Eyeballs connection timeout (`AggregateError` with blank message) on Neon PostgreSQL:**
   - Default `autoSelectFamilyAttemptTimeout` (250 ms) dropped high-RTT IPv4 connections (`Asia/Dhaka` → Neon `us-east-2`), causing both `npm run check` and `/health/ready` to fail with an empty `AggregateError.message`.
   - Fixed in `backend/src/lib/prisma.ts` and `backend/scripts/check.ts` by setting `net.setDefaultAutoSelectFamilyAttemptTimeout` (bounded to `1000–5000 ms`), attaching `pool.on('error', ...)` handlers, unwrapping `AggregateError.errors` into readable redacted messages, and expanding URI credential redaction.
2. **Database-only check isolation from optional provider variables:**
   - Added `dbOnlyEnvSchema` / `validateDbEnv` in `backend/src/app/config/env-schema.ts` and wired `backend/scripts/check.ts --db-only` to validate only `DATABASE_URL`, `DIRECT_URL`, and `DB_CONNECT_TIMEOUT_MS` so unset or incomplete optional provider secrets never block `npm run db:check`.
3. **Malformed JSON error status & redaction:**
   - Updated `backend/src/app/middlewares/globalErrorHandler.ts` to return `400 Bad Request` (`Invalid JSON payload.`) for `express.json()` parse `SyntaxError`s instead of `500`, and redacted accidental credential-bearing URLs in non-production error output.
4. **Frontend API version mismatch:**
   - Updated `frontend/services/api-client.ts` fallback `baseURL` and `frontend/env.example` from `/api` to `/api/v1` to match `backend` `API_PREFIX` and `frontend/.env.example`.

---

## 3. Verification Matrix (Executed)

| App | Command / Check | Result | Notes |
| :--- | :--- | :--- | :--- |
| `backend` | `npm run typecheck` | PASS | 0 errors (`src`, `scripts`, `prisma`, `prisma.config.ts`) |
| `backend` | `npm run lint` | PASS | 0 errors/warnings |
| `backend` | `npm run format:check` | PASS | All matched TS files formatted |
| `backend` | `npm test` | PASS | 1 suite, 7/7 tests passed |
| `backend` | `npm run build` | PASS | `tsc` compiled cleanly to `dist/` |
| `backend` | `npm run db:validate` | PASS | Prisma schema valid |
| `backend` | `npm run db:status` | PASS | 1 migration applied; database schema is up to date (read-only) |
| `backend` | `npm run check` | PASS | 12 passed, 0 warnings, 0 failed, 5 optional integrations skipped; live `SELECT 1` succeeded |
| `backend` | `npm run db:check` | PASS | Live `SELECT 1` + migrations passed; connections closed cleanly |
| `backend` | Diagnostic edge cases (`--db-only`) | PASS | Missing `DATABASE_URL` → exit `1`; malformed URL → exit `1` (redacted); invalid optional vars ignored in `--db-only` |
| `backend` | Live `/health`, `/health/ready`, `/api/v1` | PASS | `/health` 200 (liveness), `/health/ready` 200 (`SELECT 1` connected), `/api/v1` 200 (`v1`, `Asia/Dhaka`, `BDT`) |
| `frontend` | `npm run check` (`typecheck` + `lint` + `test`) | PASS | 0 TS/ESLint errors; 1 Vitest suite, 2/2 tests passed |
| `frontend` | `npm run format:check` | PASS | All matched files formatted |
| `frontend` | `npm run build` | PASS | Next.js 16.2.10 Turbopack production build succeeded (requires outbound access for `next/font/google` `Geist`/`Geist Mono`) |

---

## 4. Identity, Auth, RBAC & Frontend Auth Data Layer (Completed)

- **Schema & Migration:** Added `RefreshToken` (`refresh_tokens`) and `EmailVerificationToken` (`email_verification_tokens`) models in `backend/prisma/schema.prisma`, regenerated Prisma Client, and applied additive migration `20261222142500_add_auth_tokens` to Neon via `npm run db:deploy`.
- **Backend Auth & RBAC (`/api/v1/auth`, `/api/v1/admin/users`):**
  - Email/password signup (`CREATOR` and `STUDIO_OWNER` only; `ADMIN` seeded via `prisma/seed.ts`), login, `GET /me`, non-blocking email verification (`emailVerifiedAt` remains `null` until verified, Gmail App Password SMTP via Nodemailer), resend verification, rotated `HttpOnly` refresh tokens with family replay detection, `logout` / `logout-all`.
  - Server-side Google OAuth 2.0 Authorization Code + PKCE (`S256`) + signed `state` + `HttpOnly` nonce cookie, accepting `role=CREATOR|STUDIO_OWNER`, verifying identity server-side via Google `tokeninfo`, and linking existing verified-email accounts without role escalation.
  - `verifyAuth` (Bearer JWT + live DB `User.status` & `role` check) and `requireRole` / `verifyAdmin` middleware.
  - Admin user endpoints (`GET /api/v1/admin/users` with real DB stats, `PATCH /:userId/role`, `PATCH /:userId/status` with immediate refresh-token revocation + `AuditLog`).
- **Frontend Services & TanStack Query Hooks (No UI changes yet):**
  - `frontend/lib/auth-token.ts` (in-memory access token only), `frontend/types/auth.ts`, `frontend/services/api-client.ts` (single-flight 401 refresh queue + `withCredentials: true`), `frontend/services/auth.service.ts`, `frontend/services/admin-users.service.ts`, `frontend/hooks/use-auth.ts`, `frontend/hooks/use-admin-users.ts`.
- **Untested live external callbacks (missing credentials in `backend/.env`):**
  - Live Google OAuth callback against Google servers (`GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` not set yet; full server logic + CSRF + account linking verified via Jest mocks).
  - Live Gmail SMTP email delivery (`SMTP_USER`/`SMTP_PASS` not set yet; registration gracefully logs and succeeds without blocking).

---

## 5. Missing Setup, Gaps & Known Warnings

1. **Supplemental PostgreSQL integrity constraints not yet applied in Neon:**
   - `backend/prisma/migrations/20261222112238_init/migration.sql` contains only the Prisma-generated tables/indexes/FKs and does **not** include `backend/prisma/sql/integrity-constraints.sql`.
   - Read-only check confirmed `btree_gist` extension, `CHECK` constraints, `EXCLUDE USING gist` overlap exclusions (`slots`, active `bookings`), and `payments_one_paid_per_booking_uidx` are **not present** in Neon yet.
   - Because `20261222112238_init` is already applied, do **not** edit that historical migration; add a new additive migration before implementing slot/booking/payment mutations.
2. **Auth & Provider Environment Setup in `backend/.env`:**
   - Set `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (32+ char random secrets) and `ADMIN_EMAIL` / `ADMIN_PASSWORD`, then run `npm run db:seed` to create the seeded `ADMIN` user + 6 default Dhaka categories.
   - Set `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` (callback URI: `http://localhost:5000/api/v1/auth/google/callback`) to test live Google login.
   - Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS` (Google App Password), and `EMAIL_FROM` to enable live verification emails.
3. **Frontend local environment & UI integration pending:**
   - Create `frontend/.env.local` from `frontend/.env.example`.
   - Wire login/register/verify-email/auth-callback UI pages and role-based dashboards to `frontend/hooks/use-auth.ts` and `frontend/hooks/use-admin-users.ts` in the next step.
   - Next.js `16.2.10` emits a deprecation warning on `frontend/middleware.ts` (`middleware` → `proxy` convention).
4. **`pg-connection-string` SSL mode warning:**
   - `pg` logs a future-v9 warning when `DATABASE_URL` uses `sslmode=require` without `uselibpqcompat=true` or `sslmode=verify-full`. Non-blocking today.

---

## 6. Exact Next Command

After adding `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` to `backend/.env`, seed the default studio categories and `ADMIN` user:

```bash
cd backend && npm run db:seed && npm run check
```

Before implementing studio/slot/booking writes, also add the supplemental PostgreSQL integrity constraints as a new additive migration:

```bash
cd backend && npx prisma migrate dev --create-only --name add_integrity_constraints
```
