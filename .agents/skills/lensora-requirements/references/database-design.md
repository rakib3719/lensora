# Lensora — Database Design Overview

Detailed model-by-model field tables, indexes, and the Mermaid ER diagram are maintained in [docs/architecture/database.md](../../../../docs/architecture/database.md) and [docs/architecture/erd.md](../../../../docs/architecture/erd.md).

## Relational Architecture (21 Models)

- **Identity & Access:** `User`, `AuthAccount`, `StudioOwnerProfile`
- **Catalog & Studios:** `Category`, `Studio`, `StudioRoom`, `StudioImage`, `Facility`, `StudioFacility`, `Equipment`
- **Availability & Booking:** `AvailabilityRule`, `Slot`, `Booking`, `BookingSlot`, `BookingEquipment`
- **Payments & Reconciliation:** `Payment`, `PaymentEvent`
- **Engagement & Governance:** `Review`, `Favourite`, `Notification`, `AuditLog`

## Key Integrity Mechanisms

- **Unique Constraints:** `User.email` (normalized lowercase), `AuthAccount(provider, providerAccountId)`, `StudioOwnerProfile.userId`, `Category.slug`, `Studio.slug`, `Slot(roomId, startTime)`, `Booking.bookingReference`, `BookingSlot(bookingId, slotId)`, `BookingEquipment(bookingId, equipmentId)`, `Payment.paymentReference`, `PaymentEvent(provider, providerEventId)`, `Review.bookingId`, `Favourite(userId, studioId)`.
- **PostgreSQL-Level CHECK & Exclusion Guarantees:** Prisma cannot natively express SQL `CHECK` constraints or range `EXCLUDE` constraints in `.prisma` syntax; non-negative prices, positive quantities, `rating BETWEEN 1 AND 5`, valid `[startTime, endTime)` ranges, and room time-overlap exclusion must be enforced in reviewed SQL migrations alongside Prisma schema constraints.
- **Prisma 7 Runtime Setup:** `backend/prisma/schema.prisma` uses `prisma-client-js` with `PrismaPg` (`@prisma/adapter-pg`) and `pg.Pool` configured in `backend/src/lib/prisma.ts`; connection URLs are configured in `backend/prisma.config.ts` and validated via `src/app/config/env.ts`.

## Schema Deviations & Design Notes

1. **Monetary Types (`Int`):** Minor-unit fields (`hourlyRate`, `price`, `subtotal`, `equipmentTotal`, `totalAmount`, `priceSnapshot`, `unitPrice`, `totalPrice`, `amount`) use PostgreSQL `INTEGER` (`Int` in Prisma, supporting up to ~BDT 21.4M per booking in paisa) for clean JSON serialization without `BigInt` coercion issues.
2. **Coordinates (`Decimal(9,6)`):** `Studio.latitude` and `Studio.longitude` use `Decimal` for exact geolocation precision.
3. **Optional Password Reset Fields:** Deferred or handled via separate token/OTP mechanisms; Phase 01 focuses on core `User` + `AuthAccount` identity tables.
4. **Multiple Payments per Booking:** `Payment.bookingId` is a 1:N relation (non-unique) so failed/expired attempts don't block retries, while fulfillment is constrained to one `PAID` transaction at the service/SQL partial-unique index level.
