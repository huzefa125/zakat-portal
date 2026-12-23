-- CreateEnum
CREATE TYPE "GiftPurpose" AS ENUM ('ZAKAT', 'SADAQAH');

-- AlterTable
ALTER TABLE "Donation" ADD COLUMN     "purpose" "GiftPurpose";

-- AlterTable
ALTER TABLE "RecurringGift" ADD COLUMN     "purpose" "GiftPurpose";
