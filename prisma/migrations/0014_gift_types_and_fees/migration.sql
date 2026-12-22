-- CreateEnum
CREATE TYPE "GiftType" AS ENUM ('FITR', 'FIDYA', 'KAFFARAH_FAST', 'KAFFARAH_OATH');

-- AlterTable
ALTER TABLE "Donation" ADD COLUMN "giftType" "GiftType",
ADD COLUMN "giftQuantity" INTEGER;

-- A quantity only with a type, and at least one.
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_gift_quantity_check"
  CHECK (("giftType" IS NULL AND "giftQuantity" IS NULL)
      OR ("giftType" IS NOT NULL AND "giftQuantity" >= 1));

-- CreateIndex
CREATE INDEX "Donation_giftType_idx" ON "Donation"("giftType");

-- Fees taken from each gift: what reaches the cause is the total paid less both.
ALTER TABLE "Donation" ADD COLUMN "stripeFeeCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "platformFeeCents" INTEGER NOT NULL DEFAULT 0;
