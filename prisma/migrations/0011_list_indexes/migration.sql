-- CreateIndex
CREATE INDEX "Donation_createdAt_idx" ON "Donation"("createdAt");

-- CreateIndex
CREATE INDEX "Donation_amountCents_idx" ON "Donation"("amountCents");

-- CreateIndex
CREATE INDEX "Donation_donorName_idx" ON "Donation"("donorName");

-- CreateIndex
CREATE INDEX "Donation_campaignId_paidAt_idx" ON "Donation"("campaignId", "paidAt");

-- CreateIndex
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE INDEX "User_name_idx" ON "User"("name");

