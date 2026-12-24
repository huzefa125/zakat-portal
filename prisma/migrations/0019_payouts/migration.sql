-- CreateEnum
CREATE TYPE "PayoutFund" AS ENUM ('ZAKAT', 'SADAQAH', 'FITR', 'FIDYA', 'KAFFARAH');

-- CreateEnum
CREATE TYPE "PayoutStatus" AS ENUM ('REQUESTED', 'FIRST_APPROVED', 'APPROVED', 'PAID', 'REJECTED', 'CANCELED');

-- CreateTable
CREATE TABLE "Payout" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "fund" "PayoutFund" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" "PayoutStatus" NOT NULL DEFAULT 'REQUESTED',
    "requestedById" TEXT NOT NULL,
    "requestedByName" TEXT NOT NULL,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "firstApprovedById" TEXT,
    "firstApprovedByName" TEXT,
    "firstApprovedAt" TIMESTAMP(3),
    "finalApprovedById" TEXT,
    "finalApprovedByName" TEXT,
    "finalApprovedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "closedByName" TEXT,
    "closedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "bankSnapshot" TEXT NOT NULL DEFAULT '',
    "paidById" TEXT,
    "paidByName" TEXT,
    "paidAt" TIMESTAMP(3),
    "transferReference" TEXT,
    "proofFileId" TEXT,
    "sentMinor" INTEGER,
    "sentCurrency" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payout_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Payout_organizationId_status_idx" ON "Payout"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Payout_status_createdAt_idx" ON "Payout"("status", "createdAt");

-- AddForeignKey
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- A payout is always for a positive amount.
ALTER TABLE "Payout" ADD CONSTRAINT "Payout_amount_positive" CHECK ("amountCents" > 0);
