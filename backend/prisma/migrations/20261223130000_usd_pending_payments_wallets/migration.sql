-- New financial records are USD cents. Existing BDT rows are intentionally preserved;
-- a finance-approved conversion, if ever required, must be a separate audited migration.
ALTER TABLE "studio_rooms" ALTER COLUMN "currency" SET DEFAULT 'USD';
ALTER TABLE "bookings" ALTER COLUMN "currency" SET DEFAULT 'USD';
ALTER TABLE "payments" ALTER COLUMN "currency" SET DEFAULT 'USD';

-- The former hold model must not leave old pending bookings reserving inventory.
UPDATE "slots"
SET "status" = 'AVAILABLE', "heldUntil" = NULL, "currentBookingId" = NULL
WHERE "status" = 'HELD';
UPDATE "bookings" SET "expiresAt" = NULL WHERE "status" = 'PENDING';

-- Pending payments are intentionally non-exclusive. Only inventory that is already
-- confirmed or in progress must participate in the room overlap guard.
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_active_room_no_overlap_excl";
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_confirmed_room_no_overlap_excl"
  EXCLUDE USING gist (
    "roomId" WITH =,
    tstzrange("startTime", "endTime", '[)') WITH &&
  ) WHERE ("status" IN ('CONFIRMED', 'CHECKED_IN', 'COMPLETED'));

CREATE TYPE "WalletTransactionType" AS ENUM ('BOOKING_EARNING', 'REFUND_DEBIT', 'WITHDRAWAL_RESERVED', 'WITHDRAWAL_RELEASED', 'WITHDRAWAL_PAID');
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED');

CREATE TABLE "owner_wallets" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "availableAmount" INTEGER NOT NULL DEFAULT 0,
  "reservedAmount" INTEGER NOT NULL DEFAULT 0,
  "earnedAmount" INTEGER NOT NULL DEFAULT 0,
  "withdrawnAmount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "owner_wallets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "owner_wallets_ownerId_key" UNIQUE ("ownerId"),
  CONSTRAINT "owner_wallets_balances_check" CHECK ("availableAmount" >= 0 AND "reservedAmount" >= 0 AND "earnedAmount" >= 0 AND "withdrawnAmount" >= 0),
  CONSTRAINT "owner_wallets_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE "wallet_transactions" (
  "id" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "bookingId" TEXT,
  "paymentId" TEXT,
  "withdrawalId" TEXT,
  "type" "WalletTransactionType" NOT NULL,
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "platformFee" INTEGER NOT NULL DEFAULT 0,
  "ownerEarnings" INTEGER NOT NULL DEFAULT 0,
  "reference" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wallet_transactions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "wallet_transactions_paymentId_key" UNIQUE ("paymentId"),
  CONSTRAINT "wallet_transactions_reference_key" UNIQUE ("reference"),
  CONSTRAINT "wallet_transactions_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "owner_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "wallet_transactions_walletId_createdAt_idx" ON "wallet_transactions"("walletId", "createdAt");
CREATE INDEX "wallet_transactions_bookingId_idx" ON "wallet_transactions"("bookingId");

CREATE TABLE "withdrawal_requests" (
  "id" TEXT NOT NULL,
  "ownerId" TEXT NOT NULL,
  "walletId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "encryptedBankDetails" TEXT NOT NULL,
  "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
  "rejectionReason" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMPTZ(6),
  "paidAt" TIMESTAMPTZ(6),
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL,
  CONSTRAINT "withdrawal_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "withdrawal_requests_amount_check" CHECK ("amount" > 0),
  CONSTRAINT "withdrawal_requests_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "withdrawal_requests_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "owner_wallets"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "withdrawal_requests_ownerId_status_createdAt_idx" ON "withdrawal_requests"("ownerId", "status", "createdAt");
CREATE INDEX "withdrawal_requests_status_createdAt_idx" ON "withdrawal_requests"("status", "createdAt");
