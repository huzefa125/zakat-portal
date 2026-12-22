-- CreateEnum
CREATE TYPE "DocCheckStatus" AS ENUM ('PENDING', 'DONE', 'FAILED', 'SKIPPED');

-- AlterTable
ALTER TABLE "OrgPerson" ADD COLUMN     "sha256" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "OrgDocument" ADD COLUMN     "sha256" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "checkStatus" "DocCheckStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "extracted" JSONB,
ADD COLUMN     "checkError" TEXT,
ADD COLUMN     "checkedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "OrgPerson_sha256_idx" ON "OrgPerson"("sha256");

-- CreateIndex
CREATE INDEX "OrgDocument_sha256_idx" ON "OrgDocument"("sha256");
