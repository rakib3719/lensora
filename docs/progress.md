# Lensora — Project Progress & Foundation Baseline

Last updated: 2026-12-23 (Asia/Dhaka)

## Payment rules revision — 2026-12-23

- New booking and payment defaults are USD integer cents. Existing BDT records remain unchanged as historical records and are deliberately not converted or re-labelled.
- A `PENDING` booking does not claim slots. Checkout checks availability before creating a Stripe test-mode session; verified payment atomically claims slots, confirms exactly one booking, and cancels overlapping pending bookings.
- Stripe webhooks use the raw-body endpoint `/api/v1/payments/stripe/webhook`. Conflicting successful payments are recorded for automatic refund/reconciliation rather than displacing a confirmed reservation.
- The additive migration introduces owner wallets, immutable earnings ledger entries (10% platform commission / 90% owner earnings), and withdrawal-request storage. It must be deployed before wallet features are exposed.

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

## 4. Identity, Auth, RBAC, Governance, Cloudflare R2 & Dashboard UI (Completed)

- **Schema & Migration:** Added `RefreshToken` (`refresh_tokens`) and `EmailVerificationToken` (`email_verification_tokens`) models in `backend/prisma/schema.prisma`, regenerated Prisma Client, and applied additive migration `20261222142500_add_auth_tokens` to Neon via `npm run db:deploy`.
- **Admin & Category Seeding (Verified Idempotent Twice on Neon):**
  - Ran `npm run db:seed` twice back-to-back against Neon PostgreSQL: ensured 6 default Dhaka studio categories and a unique seeded `ADMIN` user (same UUID across repeated runs).
- **Cloudflare R2 Storage System (`backend/src/app/utils/r2Storage.ts`):**
  - Configured S3-compatible Cloudflare R2 client supporting both **public** (`R2_PUBLIC_BUCKET_NAME` + `R2_PUBLIC_URL`) and **private** (`R2_PRIVATE_BUCKET_NAME` + presigned GET URLs) buckets, magic-byte image validation (JPEG/PNG/WebP/AVIF, max 5 MB), and automatic previous-image cleanup when replacing or deleting user avatars.
  - Endpoints: `GET /api/v1/users/me`, `PATCH /api/v1/users/me` (strict schema disallowing self-service `role`/`status`/`verificationStatus` edits), `POST /api/v1/users/me/avatar`, `DELETE /api/v1/users/me/avatar`, `PATCH /api/v1/users/owners/:userId/profile` (strict ownership check: Owner A cannot edit Owner B), `GET /api/v1/users/owners/me/approved-access` (`requireApprovedOwner`), `POST /api/v1/uploads/image`, `DELETE /api/v1/uploads/image` (ownership-prefix scoped).
- **Admin Governance & User Management (`/api/v1/admin/users`):**
  - Server-side `searchTerm` (name, email, studio business name), `role`, `status`, `emailVerified` (`true`/`false`), `ownerVerificationStatus` (`PENDING`/`APPROVED`/`REJECTED`), allowlisted `sortBy`/`sortOrder`, and `page`/`limit` pagination + real DB stats overview.
  - Self-edit guards, **last active admin protection** against accidental demotion/blocking, non-bypassable owner approval (`STUDIO_OWNER` role changes initialize `PENDING` profile), explicit `PATCH /api/v1/admin/users/:userId/owner-verification`, immediate refresh-token revocation on block, and secret-free `AuditLog` entries.
- **Lensora Dark Studio Dashboard UI (`frontend/`):**
  - Redesigned `app/dashboard/layout.tsx`, `components/layout/sidebar.tsx`, `components/layout/header.tsx`, `app/dashboard/page.tsx` (role-adaptive Admin/Owner/Creator overview), `app/dashboard/users/page.tsx` (server-side search, Creator/Owner tabs, verified/unverified & status & owner-approval filters, sorting, pagination, block/unblock, role update, owner approve/reject), and `app/dashboard/profile/page.tsx` (profile editing + Cloudflare R2 photo upload/replace/delete + email verification resend).
- **Disposable Governance & R2 Test Suite:**
  - `backend/src/app/modules/admin-users/governance-and-r2.test.ts` verified double-seeding uniqueness, Creator admin denial (`403`), self-escalation rejection (`400`), Owner A vs Owner B isolation (`403`), pending vs approved owner access, immediate blocked-owner lockout (`403`), last-admin guard (`400`), allowlisted sorting, audit logs without secrets, and R2 upload/replace-cleanup/delete/cross-user-delete denial.
- **Security Note:** Real R2/Resend/Admin credentials were placed exclusively in gitignored `backend/.env` (never in tracked `backend/.env.example`).

---

## 5. Studio & Room CRUD, Dhaka Slot Availability & Admin Room Blocking (Completed)

- **Schema & Migration (`20261222173000_add_room_admin_block`):**
  - Added `isBlockedByAdmin`, `adminBlockReason`, and `blockedAt` to `StudioRoom` in `backend/prisma/schema.prisma`, with updated composite index `[studioId, isActive, isBlockedByAdmin]`.
  - Deployed additive migration to Neon PostgreSQL (`npm run db:deploy` — 3 migrations applied) and regenerated Prisma Client.
- **Dhaka Hourly Slot Engine (`backend/src/app/utils/dhakaTime.ts`):**
  - Pure `Asia/Dhaka` (`UTC+06:00`) hourly slot generation persisted as UTC `Timestamptz(6)` `Slot` records.
  - Supports **All Days Open** (7 days) or **Custom Weekly Off-Days** (e.g., Friday/Monday off), daily opening/closing hours, **recurring daily unavailable hours** (e.g., lunch/maintenance breaks), and **specific date unavailable hours** over a configurable horizon (default 14 days).
  - Blocked hours are persisted as `Slot.status = 'BLOCKED'` so future Creator booking flows cannot book them; existing `HELD` and `BOOKED` slots are never overwritten during schedule regeneration.
- **Backend Studio & Moderation APIs (`backend/src/app/modules/studios/`):**
  - Public reference: `GET /api/v1/categories` (active Dhaka studio categories).
  - Owner CRUD (`/api/v1/owner/studios/*`, protected by `verifyAuth`, `verifyStudioOwner`, `requireApprovedOwner`):
    - `GET /`, `POST /` (creates studio + primary room + R2 images + initial hourly schedule in one transaction), `PATCH /:studioId`, `DELETE /:studioId` (blocks deletion if future `HELD`/`BOOKED` slots exist, cleans up R2 images).
    - `POST /:studioId/rooms`, `PATCH /:studioId/rooms/:roomId`, `DELETE /:studioId/rooms/:roomId` (blocks activation if `isBlockedByAdmin = true` → `403`).
    - `GET /:studioId/rooms/:roomId/slots`, `PATCH /:studioId/rooms/:roomId/slots/availability` (toggles `AVAILABLE` ↔ `BLOCKED`), `POST /:studioId/rooms/:roomId/schedule` (regenerates weekly schedule + off-days + unavailable hours).
  - Admin Moderation (`/api/v1/admin/studios/*`, protected by `verifyAuth`, `verifyAdmin`):
    - `GET /` (real DB KPI overview, search, studio status filter, `hasBlockedRooms` filter, pagination).
    - `PATCH /:studioId/status` (`APPROVED` / `REJECTED` with required reason / `SUSPENDED` + `AuditLog`).
    - `PATCH /rooms/:roomId/block` (Admin block/unblock specific room with required reason + `AuditLog`; owners cannot bypass).
- **Frontend Owner & Admin Studio Consoles (`frontend/`):**
  - Added typed contracts, services, and TanStack Query hooks (`types/studio.ts`, `services/studios.service.ts`, `hooks/use-studios.ts`).
  - Added Owner Studio & Room Creation Wizard (`/dashboard/studios/new`) with Cloudflare R2 multi-image upload, live preview, delete, Active/Inactive room toggle, and interactive `SlotScheduleBuilder`.
  - Added Owner Studio & Room Management Table (`/dashboard/studios`) with KPI cards, search/status filters, inline room Active/Inactive toggles, Add/Edit Room modal, 14-day interactive `RoomSlotsModal`, and safe delete confirmations.
  - Added Admin Studios & Rooms Moderation Console (`/dashboard/admin/studios`) with 5 real DB KPI cards, Approve/Reject/Suspend Studio modal, and specific Room Block/Unblock modal with required reason.
  - Updated `components/layout/sidebar.tsx` and `app/dashboard/page.tsx` with role-based navigation links.
- **Automated Tests:**
  - `backend/src/app/modules/studios/studios.test.ts` (Dhaka slot schedule math, approved-owner guard, cross-owner 403 isolation, slot blocking, admin room block + owner bypass prevention).
  - `frontend/__tests__/components/slot-schedule-builder.test.tsx` (custom off-days, recurring unavailable hour blocking, and at-least-1-open-day guard).

---

## 6. Comprehensive Audit, Security Hardening, Studio/Slot Completeness & UI/UX Upgrade (Completed)

- **Database Integrity Constraints Applied (`20261223094500_add_integrity_constraints`):**
  - Applied `backend/prisma/sql/integrity-constraints.sql` to Neon PostgreSQL via additive migration (`4` migrations applied, `db:status` up to date): `btree_gist`, room/equipment/availability/slot/booking/payment/review `CHECK` constraints, `EXCLUDE USING gist` overlap exclusions on `slots` and active `bookings`, and `payments_one_paid_per_booking_uidx`.
- **Auth & Session Hardening:**
  - Enforced `JWT_ISSUER` (`lensora-api`) and `JWT_AUDIENCE` (`lensora-client`) across access, refresh, OAuth state, and password reset tokens.
  - Added `POST /api/v1/auth/change-password`, `POST /api/v1/auth/forgot-password`, and `POST /api/v1/auth/reset-password` with single-use hash-fingerprinted tokens, `AuditLog` entries, email notifications, and refresh-session revocation.
  - Added Origin/Referer CSRF verification (`verifyCookieRequestOrigin`) on `/auth/refresh` and `/auth/logout`, environment-aware `SameSite`/`Secure` cookie settings, split rate limiters, and clean OAuth callback error redirects.
  - Added `DashboardAuthGuard` in `frontend/` to eliminate auth flicker/unauthenticated dashboard flashes, purged all private query caches (`admin`, `owner`, `profile`, `bookings`, `payments`, `favourites`) on logout/account switch, and cleared client session flag cookie on failed refresh/logout.
- **Studio Facilities, Equipment & Slot Management Completeness:**
  - Seeded 10 Dhaka studio facilities (`npm run db:seed`), exposed `GET /api/v1/facilities`, wired `facilities` & `equipment` into studio creation/editing, and added dedicated `POST/PATCH/DELETE /api/v1/owner/studios/:studioId/equipment` endpoints.
  - Fixed past-hour slot generation in `dhakaTime.ts`, protected `BookingSlot` history during schedule regeneration, added `POST` & `DELETE /api/v1/owner/studios/:studioId/rooms/:roomId/slots`, and enhanced `listOwnerStudios` stats with real `availableSlots` and `upcomingBookings`.
- **UI/UX Redesign & Starter Template Cleanup:**
  - Aligned `app/layout.tsx` and `globals.css` with Manrope, Inter, Instrument Serif, and Lensora dark tokens (`#0D0D0D`, `#171717`, `#292929`, `#FF6B2C`, `#FAFAFA`, `#A3A3A3`).
  - Redesigned `frontend/app/page.tsx` to match `docs/lensora/homepage.png`, replaced fake mock `forgot-password/page.tsx`, wired Change Password in `dashboard/profile/page.tsx`, removed unused `mock-users.ts` & `users/columns.tsx`, fixed mobile sidebar drawer default state, added `StudioEditModal`, upgraded `/dashboard/studios/new` to 7 sections with drag-and-drop R2 uploads and `beforeunload` protection, and upgraded `RoomSlotsModal` with 5-state visual indicators (`Available`, `Booked`, `Temporarily held`, `Blocked`, `Unavailable`).
- **See Also:** [audit-report.md](audit-report.md), [handover.md](handover.md), and [authentication.md](architecture/authentication.md).

---

## 7. Remaining Setup & Known Warnings

1. **Stripe Sandbox Credentials (`backend/.env`):**
   - `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` remain unset until the Creator Hold & Stripe Checkout vertical slice is implemented.
2. **Next.js `middleware.ts` deprecation warning:**
   - Next.js `16.2.10` logs a non-blocking deprecation warning suggesting `proxy.ts` instead of `middleware.ts`.
3. **`pg-connection-string` SSL mode warning:**
   - `pg` logs a future-v9 warning when `DATABASE_URL` uses `sslmode=require` without `uselibpqcompat=true` or `sslmode=verify-full`. Non-blocking today.

---

## 8. Provider-Aware Profile Security, Simplified Date Availability, Demo Login, Public Discovery, Booking Engine & Branded Emails (Completed)

- **Availability Simplification:**
  - Replaced confusing granular hour-break toggles in `SlotScheduleBuilder` and `RoomSlotsModal` with clear **full-date blocking/unblocking** (`PATCH /api/v1/owner/studios/:studioId/rooms/:roomId/slots/date-block`), preserving hourly customer booking slots and protecting existing `BOOKED` and active `HELD` hours.
- **Provider-Aware Profile Security (`/dashboard/profile`):**
  - Added `hasPassword` and `providers` (`['EMAIL' | 'GOOGLE']`) to `IPublicUser`.
  - Enforced fresh identity verification (`POST /api/v1/auth/password/verify` -> Google re-auth or single-use 6-digit email OTP) before initial password creation (`POST /api/v1/auth/password/set`), strict current-password checks on `PATCH /api/v1/auth/password/change`, session rotation, and `ConnectedAccountsCard`.
- **Sandbox Demo Login:**
  - Added `GET /api/v1/auth/demo-accounts` (automatically disabled in production unless explicitly enabled, isolated from real admin credentials) and `Demo Admin` + `Demo Studio Owner` credential autofill buttons on `/login`.
- **Idempotent 13-Studio / 14-Room Dhaka Seed & Cloudflare R2 Media:**
  - Optimized 14 local studio photographs into `backend/prisma/seed-assets/` and added `backend/prisma/demoStudiosSeed.ts` so `npm run db:seed` uploads covers and galleries to Cloudflare R2 before persisting DB records across all 6 studio categories.
- **Public Discovery, Booking Holds, Verified Stripe Webhooks, Receipts & Branded Emails:**
  - Added public discovery endpoints (`GET /api/v1/studios`, `/studios/:slug`, `/studios/:slug/rooms/:roomId/availability`, `POST /studios/:studioId/favourite`), pending-payment bookings (`POST /api/v1/bookings/hold`) with `409` next-consecutive-slot suggestions, cancellation (`POST /api/v1/bookings/:bookingId/cancel`), downloadable `%PDF-1.4` receipts (`GET /api/v1/bookings/:bookingId/receipt`), and raw-body verified Stripe Checkout + webhook fulfillment (`POST /api/v1/payments/checkout`, `POST /api/v1/payments/verify-session`, `POST /api/v1/payments/stripe/webhook`).
  - Built `/explore`, `/studios/[slug]`, `/dashboard/bookings`, updated `/` homepage with public Featured Studios + `/explore` search routing, centered dashboard forms, and redesigned all transactional emails using `backend/src/app/utils/emailTemplates.ts`.

## 9. Exact Next Command

Seed demo accounts and studios cleanly when ready (`backend/.env` R2 + DB required):

```bash
cd backend && npm run db:seed
cd backend && npm run check && npm test && npm run build
cd frontend && npm run check && npm run build
```
