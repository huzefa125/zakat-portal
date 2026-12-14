-- Zakat categories on campaigns and donations
CREATE TYPE "ZakatCategory" AS ENUM ('FUQARA', 'MASAKIN', 'AMILIN', 'MUALLAFAH', 'RIQAB', 'GHARIMIN', 'FI_SABILILLAH', 'IBN_SABIL');

ALTER TABLE "Campaign" ADD COLUMN "category" "ZakatCategory";
ALTER TABLE "Donation" ADD COLUMN "category" "ZakatCategory";

CREATE INDEX "Campaign_category_idx" ON "Campaign"("category");
CREATE INDEX "Donation_category_idx" ON "Donation"("category");

-- Roles made by super admins
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "permissions" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Role_name_key" ON "Role"("name");

ALTER TABLE "User" ADD COLUMN "isSuperAdmin" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "roleId" TEXT;

CREATE INDEX "User_roleId_idx" ON "User"("roleId");

ALTER TABLE "User" ADD CONSTRAINT "User_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Keep everyone's access: owners become super admins, staff get a "Staff"
-- role with what staff could do before.
INSERT INTO "Role" ("id", "name", "description", "permissions", "updatedAt")
VALUES (
    'role_staff',
    'Staff',
    'Day-to-day work: donations, campaigns and organization applications.',
    ARRAY['donations.view', 'campaigns.view', 'campaigns.manage', 'organizations.view'],
    CURRENT_TIMESTAMP
);

UPDATE "User" SET "isSuperAdmin" = true WHERE "adminRole" = 'OWNER';
UPDATE "User" SET "roleId" = 'role_staff' WHERE "adminRole" = 'STAFF';

ALTER TABLE "User" DROP COLUMN "adminRole";
DROP TYPE "AdminRole";
