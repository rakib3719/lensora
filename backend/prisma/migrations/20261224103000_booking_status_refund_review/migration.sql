-- The public workflow is intentionally small and role-owned:
-- PENDING (creator cart) -> PAID (verified payment) -> APPROVED (owner accepts)
-- -> COMPLETED, with admin-approved refund cancellation as the only paid cancellation path.
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_confirmed_room_no_overlap_excl";
ALTER TABLE "bookings" ALTER COLUMN "status" DROP DEFAULT;

ALTER TYPE "BookingStatus" RENAME TO "BookingStatus_legacy";
CREATE TYPE "BookingStatus" AS ENUM ('PENDING', 'PAID', 'APPROVED', 'COMPLETED', 'CANCELLED', 'EXPIRED');

ALTER TABLE "bookings"
  ALTER COLUMN "status" TYPE "BookingStatus"
  USING (
    CASE
      WHEN "status"::text IN ('CONFIRMED', 'CHECKED_IN') THEN 'PAID'::"BookingStatus"
      ELSE "status"::text::"BookingStatus"
    END
  );
ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'PENDING';
DROP TYPE "BookingStatus_legacy";

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_paid_room_no_overlap_excl"
  EXCLUDE USING gist (
    "roomId" WITH =,
    tstzrange("startTime", "endTime", '[)') WITH &&
  ) WHERE ("status" IN ('PAID', 'APPROVED', 'COMPLETED'));

CREATE TYPE "CancellationRequestStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');
ALTER TABLE "bookings"
  ADD COLUMN "cancellationRequestStatus" "CancellationRequestStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "cancellationRequestedAt" TIMESTAMPTZ(6),
  ADD COLUMN "cancellationRequestedById" TEXT,
  ADD COLUMN "cancellationReviewedAt" TIMESTAMPTZ(6),
  ADD COLUMN "cancellationReviewedById" TEXT,
  ADD COLUMN "cancellationReviewNote" TEXT;
CREATE INDEX "bookings_cancellationRequestStatus_cancellationRequestedAt_idx"
  ON "bookings" ("cancellationRequestStatus", "cancellationRequestedAt");
