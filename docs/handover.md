# Lensora — Developer & Interview Handover Guide

Last updated: 2026-12-23 (Asia/Dhaka)

## Payment model revision (2026-12-23)

Pending bookings are intentionally non-exclusive: creators can pay later, but payment is refused if slots are no longer available. The Stripe webhook path is `/api/v1/payments/stripe/webhook`; only an `sk_test_` key is accepted. New monetary defaults are USD cents, while existing BDT data remains historical and requires a separately approved conversion plan. Deploy migration `20261223130000_usd_pending_payments_wallets` before enabling the new owner wallet ledger and withdrawal-request tables.

## 1. Repository & App Structure

- **Root:** `/Users/syedrakibhasan/rkb/lensora` (independent `backend/` and `frontend/` Node/TypeScript projects — no root `package.json`).
- **Backend (`backend/`):** Express 5.2, TypeScript 6, Prisma 7.8 (`@prisma/adapter-pg`), Zod 4.4, Jest 30 + Supertest 7.
- **Frontend (`frontend/`):** Next.js 16.2 App Router, React 19, Tailwind CSS 4, TanStack Query 5, React Hook Form 7 + Zod 4, Zustand 5, Vitest 4 + Testing Library.

## 2. Implemented Workflows

### Authentication & Session Lifecycle
- Registration (`CREATOR` or `STUDIO_OWNER` only) → bcrypt hashing → `EmailVerificationToken` email → in-memory access token (`15m`) + `HttpOnly` rotated refresh token cookie (`7d`).
- Single-flight token renewal in `frontend/services/api-client.ts` prevents duplicate refresh storms when parallel queries receive `401`.
- `DashboardAuthGuard` prevents private dashboard rendering until `/auth/refresh` or `/auth/me` resolves.
- Password change (`POST /api/v1/auth/change-password`) and password reset (`POST /api/v1/auth/forgot-password` + `/reset-password`) revoke all active refresh sessions and emit audit log records.

### Studio Owner, Room & Simplified Date Availability
- Approved `STUDIO_OWNER` accounts manage studios, rooms, R2 cover & gallery photos, facilities, and equipment add-ons under `/api/v1/owner/studios/*`.
- Ownership is derived exclusively from `req.user.userId` on the backend (`assertOwnedStudio`); client-supplied `ownerId` or approval flags are rejected by strict Zod schemas.
- Rooms blocked by an Admin (`isBlockedByAdmin = true`) cannot be re-activated or have slots opened by the owner (`403`).
- Owners block or unblock **entire Dhaka dates** via `PATCH /api/v1/owner/studios/:studioId/rooms/:roomId/slots/date-block`, protecting existing `BOOKED` and active `HELD` reservations while preserving 1-hour customer slots.

### Public Discovery, 10-Minute Booking Holds, Verified Stripe Checkout & Receipts
- Public marketplace routes (`/`, `/explore`, `/studios/[slug]`) call `/api/v1/studios*` cleanly with no authentication required; logging in is prompted only when holding slots or toggling favourites.
- `POST /api/v1/bookings/hold` validates consecutive Asia/Dhaka hours, computes server-side BDT minor-unit totals (`hourlyRate * duration + equipmentTotal`), atomically claims `Slot` rows for 10 minutes inside a PostgreSQL transaction backed by `bookings_active_room_no_overlap_excl`, and returns `409` with `nextAvailable` suggestions on conflicts.
- `POST /api/v1/payments/checkout` and `POST /api/v1/payments/stripe/webhook` verify Stripe signatures (`express.raw` mounted before `express.json()`), deduplicate via `PaymentEvent`, generate pure-Node `%PDF-1.4` receipts (`GET /api/v1/bookings/:bookingId/receipt`), and dispatch branded dark-theme HTML emails (`emailTemplates.ts`).

## 3. Required Environment Variables

### Backend (`backend/.env` — never commit secrets)
- `DATABASE_URL` & `DIRECT_URL` (Neon PostgreSQL)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (32+ chars)
- `CLIENT_URL` (`http://localhost:3000`), `APP_BASE_URL` (`http://localhost:5000`), `CORS_ORIGIN`
- `ADMIN_EMAIL` & `ADMIN_PASSWORD` (used by `npm run db:seed`)
- `ENABLE_DEMO_LOGIN`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD`, `DEMO_OWNER_EMAIL`, `DEMO_OWNER_PASSWORD` (sandbox Demo Login quick-fill)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `R2_PUBLIC_BUCKET_NAME`, `R2_PRIVATE_BUCKET_NAME`, `R2_PUBLIC_URL`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (required for live Stripe sandbox Checkout & webhooks; returns HTTP 503 if unset)

### Frontend (`frontend/.env.local`)
- `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1`

## 4. Recommended Next Steps

1. Populate `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `backend/.env` to exercise hosted Stripe test Checkout end-to-end.
2. Run `cd backend && npm run db:seed` to populate Cloudflare R2 images and the 13 Dhaka studios (14 rooms) under `demo.owner@lensora.studio`.
