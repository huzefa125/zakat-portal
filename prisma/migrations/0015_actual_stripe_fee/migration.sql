-- Set once the card fee is Stripe's actual fee rather than the estimate.
ALTER TABLE "Donation" ADD COLUMN "stripeFeeRecordedAt" TIMESTAMP(3);
