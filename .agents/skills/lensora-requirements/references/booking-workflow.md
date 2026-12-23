# Lensora — Booking Workflow

## Slot & Availability Model

1. **Weekly Schedule (`AvailabilityRule`):** Owners define recurring open hours per `StudioRoom` (`dayOfWeek` 0–6, `startTime`, `endTime`, `isActive`).
2. **Concrete Inventory (`Slot`):** One-hour half-open UTC intervals `[startTime, endTime)` linked to a `StudioRoom` (`@@unique([roomId, startTime])`).
3. **Maintenance Blocks:** Owners can mark unbooked `AVAILABLE` slots as `BLOCKED`; slots that are `HELD` or `BOOKED` cannot be overwritten or deleted.

## Hold & Confirmation Lifecycle

```text
[AVAILABLE] ──(Creator selects consecutive slots; DB transaction)──▶ [HELD] (heldUntil = now + 10m, Booking = PENDING)
     ▲                                                                 │
     │ (Expired hold reclaimed OR Creator cancels before pay)          │ (Verified Stripe payment)
     └─────────────────────────────────────────────────────────────────┼──▶ [BOOKED] (Booking = CONFIRMED)
                                                                               │
                                                                    (Check-in) ▼
                                                                          [CHECKED_IN]
                                                                               │
                                                                    (Complete) ▼
                                                                          [COMPLETED] ──▶ Eligible for 1 Review
```

## Concurrency & Double-Booking Prevention

- **All-or-Nothing Hold Transaction:**
  1. Reclaim any expired holds on the requested slots (`status = HELD AND heldUntil < NOW()`).
  2. Lock/select requested `Slot` rows in deterministic ID/startTime order (`SELECT ... FOR UPDATE` or guarded atomic update).
  3. Verify studio/room active + approved, future start time, exact count match, contiguous 1-hour intervals, and `status = AVAILABLE`.
  4. Verify requested equipment stock (`availableQuantity`) if applicable.
  5. Compute integer minor-unit `hourlyRate`, `subtotal`, `equipmentTotal`, and `totalAmount`.
  6. Create `Booking` (`PENDING`, `expiresAt`), `BookingSlot` snapshots, `BookingEquipment` snapshots, and update all `Slot` rows (`HELD`, `heldUntil`, `currentBookingId`) atomically.
- **Conflict Response (`409 Conflict`):** When any requested slot is unavailable, roll back the entire hold and compute the nearest contiguous open window of the requested duration in that room (smart next-opening suggestion).

## Cancellation & Historical Preservation

- Cancelling a booking transitions `Booking.status` to `CANCELLED`, records `cancelledAt` and `cancellationReason`, and releases held/booked future slots back to `AVAILABLE` (when policy allows), while **retaining** `BookingSlot` rows as immutable history.
