-- CreateEnum
CREATE TYPE "RecurringStatus" AS ENUM ('INCOMPLETE', 'ACTIVE', 'PAUSED', 'PAST_DUE', 'CANCELED');

-- AlterTable
ALTER TABLE "Donation" ADD COLUMN     "recurringGiftId" TEXT,
ADD COLUMN     "stripeInvoiceId" TEXT;

-- AlterTable
ALTER TABLE "Donor" ADD COLUMN     "stripeCustomerId" TEXT;

-- CreateTable
CREATE TABLE "RecurringGift" (
    "id" TEXT NOT NULL,
    "donorId" TEXT NOT NULL,
    "checkoutId" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "category" "ZakatCategory",
    "language" "Language" NOT NULL,
    "status" "RecurringStatus" NOT NULL DEFAULT 'INCOMPLETE',
    "stripeSubscriptionId" TEXT,
    "stripeCheckoutSessionId" TEXT,
    "nextPaymentAt" TIMESTAMP(3),
    "reminderSentFor" TIMESTAMP(3),
    "canceledAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringGift_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecurringGift_checkoutId_key" ON "RecurringGift"("checkoutId");

-- CreateIndex
CREATE UNIQUE INDEX "RecurringGift_stripeSubscriptionId_key" ON "RecurringGift"("stripeSubscriptionId");

-- CreateIndex
CREATE UNIQUE INDEX "RecurringGift_stripeCheckoutSessionId_key" ON "RecurringGift"("stripeCheckoutSessionId");

-- CreateIndex
CREATE INDEX "RecurringGift_donorId_idx" ON "RecurringGift"("donorId");

-- CreateIndex
CREATE INDEX "RecurringGift_status_nextPaymentAt_idx" ON "RecurringGift"("status", "nextPaymentAt");

-- CreateIndex
CREATE UNIQUE INDEX "Donation_stripeInvoiceId_key" ON "Donation"("stripeInvoiceId");

-- CreateIndex
CREATE INDEX "Donation_recurringGiftId_idx" ON "Donation"("recurringGiftId");

-- CreateIndex
CREATE UNIQUE INDEX "Donor_stripeCustomerId_key" ON "Donor"("stripeCustomerId");

-- AddForeignKey
ALTER TABLE "RecurringGift" ADD CONSTRAINT "RecurringGift_donorId_fkey" FOREIGN KEY ("donorId") REFERENCES "Donor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Donation" ADD CONSTRAINT "Donation_recurringGiftId_fkey" FOREIGN KEY ("recurringGiftId") REFERENCES "RecurringGift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

