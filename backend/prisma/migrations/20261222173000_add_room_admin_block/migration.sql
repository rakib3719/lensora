-- DropIndex
DROP INDEX "studio_rooms_studioId_isActive_idx";

-- AlterTable
ALTER TABLE "studio_rooms"
ADD COLUMN "isBlockedByAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "adminBlockReason" TEXT,
ADD COLUMN "blockedAt" TIMESTAMPTZ(6);

-- CreateIndex
CREATE INDEX "studio_rooms_studioId_isActive_isBlockedByAdmin_idx" ON "studio_rooms"("studioId", "isActive", "isBlockedByAdmin");
