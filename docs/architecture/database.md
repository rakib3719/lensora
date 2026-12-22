# Lensora — Database Architecture

## Overview

Lensora uses **PostgreSQL** (hosted on **Neon**) with **Prisma ORM v7** (`prisma-client-js` + `@prisma/adapter-pg` + `pg.Pool`).

- **Timestamps:** All temporal columns use `DateTime @db.Timestamptz(6)` stored in UTC and converted to `Asia/Dhaka` (`UTC+06:00`) at display/calendar boundaries.
- **Monetary Values:** Stored as integer minor units (`Int` in paisa/cents) alongside an explicit `currency` string (`BDT` default). Floating-point types are never used for prices or totals.
- **Referential Integrity:** Historical booking, slot snapshot, equipment snapshot, and payment records use `onDelete: Restrict` or `SetNull` rather than destructive cascades.

## Models Summary (21 Models)

| Model | Table | Purpose | Key Constraints & Indexes |
| :--- | :--- | :--- | :--- |
| `User` | `users` | Core identity for `CREATOR`, `STUDIO_OWNER`, `ADMIN` | `@unique(email)`, `@@index([role, status])` |
| `AuthAccount` | `auth_accounts` | External OAuth accounts (Google) linked to `User` | `@@unique([provider, providerAccountId])`, `@@index([userId])` |
| `StudioOwnerProfile` | `studio_owner_profiles` | Studio owner business details & admin verification | `@unique(userId)`, `@@index([verificationStatus])` |
| `Category` | `categories` | Supported studio categories | `@unique(name)`, `@unique(slug)`, `@@index([isActive])` |
| `Studio` | `studios` | Studio listings owned by a verified `STUDIO_OWNER` | `@unique(slug)`, indexes on `ownerId`, `categoryId`, `[status, isActive, deletedAt]`, `[city, area]`, `[isFeatured, status]` |
| `StudioRoom` | `studio_rooms` | Bookable rooms within a studio (at least 1 default room) | `@@index([studioId, isActive])`, `@@index([hourlyRate, capacity])` |
| `StudioImage` | `studio_images` | Ordered studio gallery images with storage keys | `@@index([studioId, sortOrder])` |
| `Facility` | `facilities` | Reusable studio amenities | `@unique(name)` |
| `StudioFacility` | `studio_facilities` | Many-to-many join between `Studio` and `Facility` | `@@id([studioId, facilityId])` |
| `Equipment` | `equipment` | Studio add-on gear (`PER_HOUR` / `PER_SESSION`) | `@@index([studioId, isActive])` |
| `AvailabilityRule` | `availability_rules` | Weekly open hours per `StudioRoom` | `@@index([roomId, dayOfWeek, isActive])` |
| `Slot` | `slots` | 1-hour half-open UTC inventory intervals per room | `@@unique([roomId, startTime])`, indexes on `[roomId, status, startTime]`, `[status, heldUntil]`, `[currentBookingId]` |
| `Booking` | `bookings` | Reservation header, hold expiry, server-computed totals | `@unique(bookingReference)`, indexes on `[creatorId, status, createdAt]`, `[roomId, startTime, endTime]`, `[status, expiresAt]` |
| `BookingSlot` | `booking_slots` | Historical slot snapshot per booking | `@@unique([bookingId, slotId])` |
| `BookingEquipment` | `booking_equipment` | Historical add-on equipment price snapshot | `@@unique([bookingId, equipmentId])` |
| `Payment` | `payments` | Checkout attempts & verified payments | `@unique(paymentReference)`, `@unique(providerSessionId)`, `@@index([bookingId, status])` |
| `PaymentEvent` | `payment_events` | Atomic webhook deduplication log | `@@unique([provider, providerEventId])` |
| `Review` | `reviews` | Verified creator review (1 per completed booking) | `@unique(bookingId)`, indexes on `[studioId, createdAt]`, `[userId]` |
| `Favourite` | `favourites` | Saved studios per user | `@@unique([userId, studioId])` |
| `Notification` | `notifications` | In-app notifications & read status | `@@index([userId, readAt, createdAt])` |
| `AuditLog` | `audit_logs` | Privileged admin/moderation audit trail | `@@index([actorId, createdAt])`, `@@index([resourceType, resourceId])` |

## Booking & Payment Lifecycles

- **Booking:** `PENDING` (10-min hold) → `CONFIRMED` (verified payment) → `CHECKED_IN` → `COMPLETED` (review eligible); or `PENDING` → `EXPIRED` / `CANCELLED`.
- **Slot:** `AVAILABLE` ↔ `HELD` (linked via `currentBookingId` & `heldUntil`) → `BOOKED`; or `AVAILABLE` ↔ `BLOCKED` (maintenance).
- **Payment:** `PENDING` / `PROCESSING` → `PAID` | `FAILED` | `CANCELLED`; `PAID` → `REFUNDED` | `PARTIALLY_REFUNDED`.

## Slot Locking & Double-Booking Prevention Strategy

1. **Application Transaction:** Reclaim expired holds (`status = 'HELD' AND heldUntil < NOW()`), lock requested `Slot` rows in deterministic order inside `prisma.$transaction`, verify `AVAILABLE` status + contiguous intervals + active studio/room, and atomically update `Slot` rows + `Booking`.
2. **Database Guarantees (`prisma/sql/integrity-constraints.sql`):**
   - `@@unique([roomId, startTime])` on `slots`.
   - PostgreSQL `EXCLUDE USING gist` on `slots` (`roomId` + `tstzrange(startTime, endTime, '[)')`) and partial `EXCLUDE USING gist` on active `bookings` (`PENDING`, `CONFIRMED`, `CHECKED_IN`).
   - Partial unique index `payments_one_paid_per_booking_uidx` enforcing at most one `PAID` payment per booking.
   - `CHECK` constraints for non-negative minor-unit money, positive capacity/quantities/duration, valid `dayOfWeek` (`0..6`), valid `rating` (`1..5`), and `endTime > startTime`.

## Migration Commands

1. **Initial development migration (after setting `DATABASE_URL` in `backend/.env`):**
   ```bash
   cd backend
   npx prisma migrate dev --create-only --name init
   # Append prisma/sql/integrity-constraints.sql to the generated migration.sql, then apply:
   npm run db:migrate
   ```
2. **Production deployment:**
   ```bash
   cd backend
   npm run db:deploy
   ```

## Limitations & Future Extensions

- `Prisma` schema syntax cannot natively declare PostgreSQL `CHECK` or `EXCLUDE USING gist` constraints; keep `prisma/sql/integrity-constraints.sql` synced with future migrations.
- Multi-room studios, variable-rate promos, and Stripe Connect split payouts can extend `StudioRoom` and `Payment` without breaking existing foreign keys.
