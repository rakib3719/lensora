# Lensora — Business Rules

These 24 business rules govern all backend services, database constraints, and frontend flows:

1. **Multi-Studio Ownership:** One `STUDIO_OWNER` can manage multiple studios (`Studio.ownerId -> User.id`).
2. **Public Visibility Gate:** Only studios with `status = APPROVED`, `isActive = true`, and `deletedAt = null` appear in public discovery.
3. **Owner Eligibility Gate:** Only eligible owners (`User.status = ACTIVE` and `StudioOwnerProfile.verificationStatus = APPROVED`) can publish approved studios.
4. **Consecutive Hourly Slots:** Bookings consist of contiguous 1-hour slots (`Slot`) within a single `StudioRoom`.
5. **No Double Booking:** The same `StudioRoom` cannot be booked or held by multiple customers for overlapping time periods (enforced with DB transactions, unique room+start slot constraints, and PostgreSQL exclusion/integrity rules).
6. **10-Minute Checkout Hold:** Starting checkout atomically marks requested slots as `HELD` with `heldUntil = NOW() + BOOKING_HOLD_MINUTES` (default `10` minutes).
7. **Safe Expired-Hold Release:** Expired holds release inventory (`HELD -> AVAILABLE`, clearing `currentBookingId` and `heldUntil`) only when the slot is still held by that exact expired booking, both on demand and via cleanup.
8. **Verified Payment Required:** A `Booking` moves to `CONFIRMED` and its slots to `BOOKED` **only** after server-side payment verification (verified Stripe webhook or server-retrieved paid session).
9. **No Client-Side Trust:** Client redirect success pages (`/checkout/success`) must never confirm a booking; they only trigger status polling/re-fetch.
10. **Server-Authoritative Totals:** `subtotal`, `equipmentTotal`, and `totalAmount` are always computed on the server; client-supplied totals are ignored.
11. **Historical Rate Snapshots:** `Booking.hourlyRate` and `BookingSlot.priceSnapshot` retain the original rate at booking time regardless of later studio price edits.
12. **Historical Equipment Snapshots:** `BookingEquipment` retains `quantity`, `unitPrice`, `pricingType`, and `totalPrice` snapshots at booking time.
13. **Verified Reviews Only:** A `Review` can be submitted only for a `Booking` in `COMPLETED` status owned by that creator.
14. **One Review Per Booking:** Enforced at the database level via unique `Review.bookingId`.
15. **Blocked User Cutoff:** Users with `User.status = BLOCKED` are rejected on private API authentication checks immediately (DB/session verification, not trusting stale JWT claims alone).
16. **Slot Edit Protection:** Confirmed (`BOOKED`) or active `HELD` slots prevent conflicting slot edits, deletions, or maintenance blocks.
17. **Backend Permission Enforcement:** All role, status, and ownership rules are enforced in backend services and database queries.
18. **Transactional Critical Paths:** Hold creation, hold expiry reclamation, payment fulfillment, and cancellation inventory release run inside database transactions (`prisma.$transaction`).
19. **Idempotent Webhooks:** Repeated Stripe webhook events are deduplicated atomically via `PaymentEvent` (`@@unique([provider, providerEventId])`); late/duplicate charges go to reconciliation without displacing newer bookings.
20. **Immutable Financial & Booking History:** Preserve `Booking`, `BookingSlot`, `Payment`, and `PaymentEvent` records (use soft-delete/status transitions instead of destructive deletion).
21. **Display Timezone:** `Asia/Dhaka` (`APP_TIMEZONE=Asia/Dhaka`) is the default display and studio-calendar boundary timezone.
22. **UTC Storage:** Persist all timestamps in UTC using PostgreSQL `TIMESTAMPTZ` (`DateTime` in Prisma).
23. **Integer Minor-Unit Money:** Store all prices and totals as integer minor units (`Int` / `BigInt`) with an explicit `currency` (`DEFAULT_CURRENCY=BDT`). Never use floats for money.
24. **No Assumed Financial Rates:** Never hardcode platform commission percentages, cancellation fees, or refund percentages until explicitly configured by product requirements.
