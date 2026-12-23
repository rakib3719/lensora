# Lensora — Comprehensive Code Audit & Refactoring Report

Date: 2026-12-23 (Asia/Dhaka)

## 1. Existing Implementation Analysis

Before refactoring, the repository contained a working Foundation + Identity/Governance + initial Studio/Room CRUD baseline across `backend/` (Express 5, TypeScript, Prisma 7 + Neon PostgreSQL) and `frontend/` (Next.js 16 App Router, Tailwind CSS 4, TanStack Query 5, React Hook Form + Zod). However, several cross-cutting gaps and starter-template remnants were identified across authentication, session lifecycle, slot integrity, Studio Owner CRUD completeness, and UI/UX design consistency.

## 2. Critical Issues Discovered

1. **Missing JWT Issuer & Audience Enforcement:** `signAccessToken` / `signRefreshToken` and their verifiers did not set or validate `iss` and `aud` claims (`lensora-access` skill requirement).
2. **Missing Password Change & Real Password Reset:** `frontend/app/(auth)/forgot-password/page.tsx` was still a fake starter mock OTP form, and `frontend/app/dashboard/profile/page.tsx` had a `"Coming next"` placeholder for password updates with no backend session revocation upon password change.
3. **Google OAuth Callback Raw JSON Errors:** Non-403 errors in `googleAuthCallback` fell through to Express JSON error output instead of redirecting cleanly to `/login?error=...`.
4. **Incomplete Logout Cache Clearing & Auth Flicker Risk:** `useLogout` only cleared `['admin']` TanStack Query caches (leaving `['owner']` cached across account switches), `DashboardLayout` lacked a client auth guard preventing brief private-shell rendering when refresh failed, and `lensora_logged_in` was not cleared client-side on network/refresh failure.
5. **CSRF & Cookie Environment Handling:** Cookie-based `/auth/refresh` and `/auth/logout` lacked Origin/Referer verification, and production cross-origin HTTPS `SameSite=None; Secure` handling was missing.
6. **Past Slot Generation & `BookingSlot` Deletion Bug:** `generateHourlySlotsFromSchedule` generated past hours for the current Dhaka day, `updateOwnerRoom` could crash on `BookingSlot` `onDelete: Restrict` foreign keys when regenerating schedules, and individual slot creation/deletion endpoints were missing.
7. **Missing Studio Edit, Facilities & Equipment CRUD:** Owners could not edit an existing studio's profile/media/facilities/equipment from the UI, and `Facility` / `Equipment` models were not exposed in studio workflows.
8. **Database Integrity Constraints Not Deployed:** `backend/prisma/sql/integrity-constraints.sql` (`btree_gist`, `CHECK`, `EXCLUDE USING gist`, partial unique index) had not been applied to Neon PostgreSQL.
9. **Homepage & Mock Remnants:** `frontend/app/page.tsx` was still the blue/purple starter template, `frontend/data/mock-users.ts` and `frontend/app/dashboard/users/columns.tsx` were leftover mock files, `Sidebar` defaulted `sidebarOpen: true` (blocking mobile screens on load), and `Header` rendered redundant logout buttons.

## 3. Improvements Implemented

### Authentication & Session Management
- Added `JWT_ISSUER` (`lensora-api`) and `JWT_AUDIENCE` (`lensora-client`) signing and verification across all access, refresh, OAuth state, and password reset tokens (`backend/src/app/utils/jwt.ts`).
- Implemented `POST /api/v1/auth/change-password`, `POST /api/v1/auth/forgot-password`, and `POST /api/v1/auth/reset-password` with single-use hash-fingerprinted tokens, `AuditLog` entries, email notifications, and full refresh-session revocation (`auth.service.ts`, `auth.controller.ts`, `auth.validation.ts`).
- Split rate limiters in `auth.route.ts` (`loginRateLimiter` with `skipSuccessfulRequests: true`, `authActionRateLimiter`, `refreshRateLimiter`).
- Added `verifyCookieRequestOrigin` CSRF origin check on `/auth/refresh` and `/auth/logout` and environment-aware `SameSite`/`Secure` cookie options (`authCookies.ts`).
- Standardized `googleAuthCallback` to redirect all failures cleanly to `/login?error=...`.
- Added `DashboardAuthGuard` in `frontend/components/layout/dashboard-auth-guard.tsx`, cleared all private TanStack Query caches on login/register/logout, and added `clearClientSessionFlag()` on failed refresh/logout to prevent redirect loops.
- Replaced mock `forgot-password/page.tsx` and wired the real Change Password form in `dashboard/profile/page.tsx`.

### Studio, Facilities, Equipment & Slot Availability
- Seeded 10 standard Dhaka studio facilities in `backend/prisma/seed.ts` and exposed `GET /api/v1/facilities`.
- Added full studio `facilities` + `equipment` support on studio creation/update and dedicated owner equipment endpoints (`POST/PATCH/DELETE /api/v1/owner/studios/:studioId/equipment`).
- Enhanced `listOwnerStudios` stats with real PostgreSQL `availableSlots` and `upcomingBookings` counts.
- Fixed past-hour slot generation in `dhakaTime.ts`, fixed `BookingSlot`-safe schedule regeneration in `updateOwnerRoom`, prevented modifying past slots or admin-blocked room slots in `updateOwnerRoomSlots`, and added `POST` & `DELETE /api/v1/owner/studios/:studioId/rooms/:roomId/slots`.
- Applied additive migration `20261223094500_add_integrity_constraints` to Neon PostgreSQL (`btree_gist`, `CHECK`, `EXCLUDE USING gist`, `payments_one_paid_per_booking_uidx`).

### UI/UX & Design System
- Aligned `app/layout.tsx` and `globals.css` to Manrope headings, Inter body, Instrument Serif editorial accents, and Lensora dark tokens (`#0D0D0D`, `#171717`, `#292929`, `#FF6B2C`, `#FAFAFA`, `#A3A3A3`).
- Redesigned `frontend/app/page.tsx` to match `docs/lensora/homepage.png` and `lensora-design` using live `GET /api/v1/categories` data.
- Removed unused `mock-users.ts`, `users/columns.tsx`, and ambient glow blobs; refactored `Sidebar` (mobile drawer closed by default) and `Header` (breadcrumbs + clean user menu).
- Enhanced Studio Owner Overview (`dashboard/page.tsx`), created `StudioEditModal`, upgraded `dashboard/studios/page.tsx` (with mobile room cards + Edit Studio), upgraded `dashboard/studios/new/page.tsx` (7 structured sections, drag-and-drop R2 uploads, cover selection, equipment & facilities, live preview, inline validation, `beforeunload` guard), and upgraded `SlotScheduleBuilder` + `RoomSlotsModal` (5-state legend: Available, Booked, Temporarily held, Blocked, Unavailable; date-specific maintenance blocks; individual slot creation & deletion).

## 4. Verification Summary

| Check | Scope | Result |
| :--- | :--- | :--- |
| `backend` `npm run typecheck` | `src`, `scripts`, `prisma`, `prisma.config.ts` | PASS (0 errors) |
| `backend` `npm run lint` | ESLint + Prettier (`src`, `scripts`) | PASS (0 errors/warnings) |
| `backend` `npm test` | Jest + Supertest (4 suites, 18 tests — mocked Prisma) | PASS (18/18 passed) |
| `backend` `npm run build` | `tsc` compilation to `dist/` | PASS |
| `backend` `npm run check` | Live Neon DB (`SELECT 1`), 4 migrations, env & integrations | PASS (16 passed, 2 skipped optional Stripe/Cloudinary) |
| `frontend` `npm run check` | `tsc --noEmit`, ESLint, Vitest (6 suites, 12 tests) | PASS (12/12 passed, 0 warnings) |
| `frontend` `npm run build` | Next.js 16.2.10 production build (13 routes) | PASS |
| Headless Chrome E2E | Live `localhost:3000` + `localhost:5000` + Neon DB across `375`–`1920px` | PASS (0 console errors, 0 5xx, 0 overflow; verified register, reload persistence, studio+room create, slots modal, logout) |

## 5. Status Classification

- **Implemented & Verified:** Email/password auth, JWT issuer/audience, refresh rotation & replay detection, CSRF origin check, password change/forgot/reset flows, RBAC & block enforcement, Studio/Room/Equipment/Facility CRUD, R2 image upload/cleanup, Dhaka/UTC slot engine + DB integrity constraints migration, Lensora homepage, Auth UI, Owner & Admin dashboards.
- **Implemented & Verified with Mocked Provider / Unit Tests:** Google OAuth callback & CSRF state verification (`auth.test.ts` mocks Google tokeninfo endpoint; live Google login requires user-initiated browser consent with configured `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`).
- **Remaining Work (Future Vertical Slices):** Public studio discovery (`/explore`, `/studios/[slug]`), Creator 10-minute slot holds (`POST /api/v1/bookings/hold`), Stripe sandbox checkout & webhook reconciliation, PDF receipt download, Creator reviews & favourites.
