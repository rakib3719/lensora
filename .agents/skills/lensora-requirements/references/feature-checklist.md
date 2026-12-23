# Lensora — Feature Checklist

Mark items `[x]` **only after** implementation and tests are verified.

## Phase 01 — Foundation & Database (Current Phase)
- [x] Requirements skill & reference docs (`.agents/skills/lensora-requirements/`)
- [x] Centralized Zod-validated env & config (`src/app/config/env.ts`, `index.ts`)
- [x] Neon PostgreSQL + Prisma 7 schema & client setup (`prisma/schema.prisma`, `src/lib/prisma.ts`)
- [ ] Live Neon PostgreSQL `SELECT 1` check & initial migration (pending user `DATABASE_URL` in `backend/.env`)
- [x] Express foundation (`/health`, `/health/ready`, `/api/v1`, error handler, graceful shutdown)
- [x] System diagnostic script (`backend/scripts/check.ts`, `npm run check`)
- [x] Architecture & ERD documentation (`docs/architecture/`)

## Phase 02 — Auth, RBAC & User Management
- [ ] Email/password registration (`CREATOR` or pending `STUDIO_OWNER` only) & login
- [ ] Google OAuth login & `AuthAccount` linking
- [ ] JWT access/refresh tokens + blocked-user & role-change enforcement
- [ ] Admin seed + Admin user management (role change, block/unblock, owner approval)
- [ ] Protected frontend auth routes & middleware

## Phase 03 — Studios, Categories, Facilities, Equipment & Discovery
- [ ] Owner-scoped Studio, Room, Image upload, Equipment CRUD
- [ ] Admin Category, Facility, Studio approval, suspension & featured management
- [ ] Public Explore search, filters, sort, pagination & Lensora dark homepage (`docs/lensora/homepage.png`)
- [ ] Favourite studios

## Phase 04 — Slots, Availability & Atomic Booking Holds
- [ ] Weekly `AvailabilityRule`, slot generation, maintenance blocks
- [ ] All-or-nothing 10-minute hold transaction + concurrency tests
- [ ] Smart next consecutive slot suggestion on 409 conflict
- [ ] Automatic & on-demand expired hold cleanup

## Phase 05 — Stripe Sandbox Payments, Webhooks, Notifications & Receipts
- [ ] Server-quote Stripe Checkout Session creation
- [ ] Verified raw-body webhook handler + `PaymentEvent` idempotency + late payment reconciliation
- [ ] Transactional email confirmation + downloadable PDF receipts
- [ ] Real-time availability updates

## Phase 06 — Dashboards, Reviews, Refunds & QA
- [ ] Creator Dashboard, Owner Dashboard (check-in, complete, analytics), Admin Dashboard
- [ ] Verified 1-per-completed-booking reviews & moderation
- [ ] Cancellation & refund workflows + AuditLog
- [ ] End-to-end QA, security audit, README & deployment readiness
