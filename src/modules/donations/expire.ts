import { db } from "@/lib/db";
import type { PaymentGateway } from "./stripe";

const HOUR_MS = 60 * 60 * 1000;

/**
 * Cancels checkouts abandoned for an hour, so they stop counting towards the
 * guest threshold and can no longer be paid.
 */
export async function expirePendingDonations(gateway: PaymentGateway) {
  const stale = await db().donation.findMany({
    where: {
      status: "PENDING",
      createdAt: { lt: new Date(Date.now() - HOUR_MS) },
    },
    take: 200,
    orderBy: { createdAt: "asc" },
  });
  let expired = 0;
  for (const donation of stale) {
    try {
      if (donation.stripeCheckoutSessionId) {
        await gateway.expirePage(donation.stripeCheckoutSessionId);
      } else if (donation.stripePaymentIntentId) {
        await gateway.cancel(donation.stripePaymentIntentId);
      }
    } catch (error) {
      // Already paid or processing: the webhook decides its status.
      console.warn(`Could not cancel donation ${donation.id}`, error);
      continue;
    }
    const { count } = await db().donation.updateMany({
      where: { id: donation.id, status: "PENDING" },
      data: { status: "FAILED" },
    });
    expired += count;
  }
  return expired;
}
