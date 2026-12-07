-- CreateIndex
CREATE INDEX "Donation_unsent_receipt_idx" ON "Donation"("paidAt") WHERE (status = 'PAID' AND "receiptSentAt" IS NULL);

-- CreateIndex
CREATE INDEX "ProcessedStripeEvent_processedAt_idx" ON "ProcessedStripeEvent"("processedAt");
