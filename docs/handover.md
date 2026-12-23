# Lensora — Developer & Interview Handover Guide

Last updated: 2026-12-23 (Asia/Dhaka)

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

### Studio Owner & Room Management
- Approved `STUDIO_OWNER` accounts manage studios, rooms, R2 cover & gallery photos, facilities, and equipment add-ons under `/api/v1/owner/studios/*`.
- Ownership is derived exclusively from `req.user.userId` on the backend (`assertOwnedStudio`); client-supplied `ownerId` or approval flags are rejected by strict Zod schemas.
- Rooms blocked by an Admin (`isBlockedByAdmin = true`) cannot be re-activated or have slots opened by the owner (`403`).

### Slot & Availability Management
- All studio calendar selections operate in `Asia/Dhaka` (`UTC+06:00`) and persist as UTC `TIMESTAMPTZ` half-open `[startTime, endTime)` intervals in `slots`.
- Past hours on the current Dhaka day are excluded from generation and rejected on manual creation/update.
- PostgreSQL `EXCLUDE USING gist` constraints (`slots_room_no_overlap_excl`, `bookings_active_room_no_overlap_excl`) backstop application validation against concurrent overlapping inventory.
- `RoomSlotsModal` distinguishes `Available`, `Booked`, `Temporarily held`, `Blocked`, and `Unavailable` states and supports toggling, adding individual/multiple hourly slots, date-specific maintenance blocking, and deleting eligible unreferenced slots.

## 3. Required Environment Variables

### Backend (`backend/.env` — never commit secrets)
- `DATABASE_URL` & `DIRECT_URL` (Neon PostgreSQL)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (32+ chars)
- `CLIENT_URL` (`http://localhost:3000`), `APP_BASE_URL` (`http://localhost:5000`), `CORS_ORIGIN`
- `ADMIN_EMAIL` & `ADMIN_PASSWORD` (used by `npm run db:seed`)
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT`, `R2_PUBLIC_BUCKET_NAME`, `R2_PRIVATE_BUCKET_NAME`, `R2_PUBLIC_URL`
- Future slice: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`

### Frontend (`frontend/.env.local`)
- `NEXT_PUBLIC_API_URL=http://localhost:5000/api/v1`

## 4. Recommended Next Development Task

Implement the **Public Studio Discovery & Creator Booking Hold Slice**:
1. Add public `GET /api/v1/studios` (search, area, category, date, capacity, price range, allowlisted sort, `APPROVED` + `isActive` + `deletedAt = null` + `APPROVED` active owner gate) and `GET /api/v1/studios/:slug`.
2. Build `/explore` and `/studios/[slug]` frontend discovery and room-slot selection pages connected to the homepage hero search bar.
3. Implement transactional 10-minute slot holds (`POST /api/v1/bookings/hold`) with `SELECT ... FOR UPDATE`, server-authoritative BDT minor-unit pricing, `409` next-consecutive-slot suggestions, and Stripe sandbox checkout + webhook fulfillment.
