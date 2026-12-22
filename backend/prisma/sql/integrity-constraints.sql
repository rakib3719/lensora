-- =============================================================================
-- Lensora Supplemental PostgreSQL Integrity Constraints
-- Append these statements to your initial Prisma SQL migration after running:
--   npx prisma migrate dev --create-only --name init
-- and before applying the migration with:
--   npx prisma migrate dev
-- =============================================================================

-- Required for exclusion constraints combining UUID/text equality with tstzrange overlap
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- 1. StudioRoom: capacity > 0 and non-negative integer minor-unit rate
ALTER TABLE "studio_rooms"
  ADD CONSTRAINT "studio_rooms_capacity_positive_chk" CHECK ("capacity" > 0),
  ADD CONSTRAINT "studio_rooms_hourly_rate_non_negative_chk" CHECK ("hourlyRate" >= 0);

-- 2. Equipment: non-negative price and positive available quantity
ALTER TABLE "equipment"
  ADD CONSTRAINT "equipment_price_non_negative_chk" CHECK ("price" >= 0),
  ADD CONSTRAINT "equipment_available_quantity_positive_chk" CHECK ("availableQuantity" > 0);

-- 3. AvailabilityRule: valid weekday (0=Sunday..6=Saturday)
ALTER TABLE "availability_rules"
  ADD CONSTRAINT "availability_rules_day_of_week_chk" CHECK ("dayOfWeek" BETWEEN 0 AND 6);

-- 4. Slot: valid half-open time interval + DB-level room overlap exclusion
ALTER TABLE "slots"
  ADD CONSTRAINT "slots_time_range_chk" CHECK ("endTime" > "startTime"),
  ADD CONSTRAINT "slots_room_no_overlap_excl"
    EXCLUDE USING gist (
      "roomId" WITH =,
      tstzrange("startTime", "endTime", '[)') WITH &&
    );

-- 5. Booking: valid time range, positive duration, non-negative integer money,
--    and DB-level double-booking exclusion for active/confirmed/checked-in holds
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_time_range_chk" CHECK ("endTime" > "startTime"),
  ADD CONSTRAINT "bookings_duration_positive_chk" CHECK ("duration" > 0),
  ADD CONSTRAINT "bookings_amounts_non_negative_chk" CHECK (
    "hourlyRate" >= 0 AND
    "subtotal" >= 0 AND
    "equipmentTotal" >= 0 AND
    "totalAmount" >= 0
  ),
  ADD CONSTRAINT "bookings_active_room_no_overlap_excl"
    EXCLUDE USING gist (
      "roomId" WITH =,
      tstzrange("startTime", "endTime", '[)') WITH &&
    )
    WHERE ("status" IN ('PENDING', 'CONFIRMED', 'CHECKED_IN'));

-- 6. BookingSlot & BookingEquipment: non-negative snapshots and positive quantities
ALTER TABLE "booking_slots"
  ADD CONSTRAINT "booking_slots_price_snapshot_non_negative_chk" CHECK ("priceSnapshot" >= 0);

ALTER TABLE "booking_equipment"
  ADD CONSTRAINT "booking_equipment_quantity_positive_chk" CHECK ("quantity" > 0),
  ADD CONSTRAINT "booking_equipment_prices_non_negative_chk" CHECK ("unitPrice" >= 0 AND "totalPrice" >= 0);

-- 7. Payment: non-negative amount and at most one PAID fulfillment per booking
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_non_negative_chk" CHECK ("amount" >= 0);

CREATE UNIQUE INDEX IF NOT EXISTS "payments_one_paid_per_booking_uidx"
  ON "payments" ("bookingId")
  WHERE ("status" = 'PAID');

-- 8. Review: rating between 1 and 5
ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_rating_range_chk" CHECK ("rating" BETWEEN 1 AND 5);
