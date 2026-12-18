import type Stripe from "stripe";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { enqueueReceipt, enqueueStripeFee, queue } from "@/lib/queue";

type Tx = Prisma.TransactionClient;

const idOf = (value: string | { id: string } | null) =>
  typeof value === "string" ? value : (value?.id ?? null);

async function findDonation(
  tx: Tx,
  paymentIntentId: string | null,
  donationId?: string,
) {
  if (!paymentIntentId) return null;
  return tx.donation.findFirst({
    where: {
      OR: [
        { stripePaymentIntentId: paymentIntentId },
        // Covers a crash between creating the intent and saving its ID.
        ...(donationId
          ? [{ id: donationId, stripePaymentIntentId: null }]
          : []),
      ],
    },
  });
}

async function apply(tx: Tx, event: Stripe.Event) {
  switch (event.type) {
    case "payment_intent.succeeded": {
      const intent = event.data.object;
      const donation = await findDonation(
        tx,
        intent.id,
        intent.metadata.donationId,
      );
      if (!donation) return;
      const expected = donation.amountCents + donation.feeCoveredCents;
      if (intent.amount_received !== expected) {
        throw new Error(`Amount mismatch on donation ${donation.id}`);
      }
      // Never overwrites a refund or dispute that arrived first.
      const { count } = await tx.donation.updateMany({
        where: {
          id: donation.id,
          status: { in: ["PENDING", "PROCESSING", "FAILED"] },
        },
        data: {
          status: "PAID",
          paidAt: new Date(event.created * 1000),
          stripePaymentIntentId: intent.id,
        },
      });
      if (count) {
        await enqueueReceipt(donation.id, tx);
        await enqueueStripeFee(donation.id, tx);
      }
      return;
    }
    case "payment_intent.processing": {
      // A bank debit was submitted; the money arrives in a few business days.
      const intent = event.data.object;
      const donation = await findDonation(
        tx,
        intent.id,
        intent.metadata.donationId,
      );
      if (!donation) return;
      await tx.donation.updateMany({
        where: { id: donation.id, status: "PENDING" },
        data: { status: "PROCESSING", stripePaymentIntentId: intent.id },
      });
      return;
    }
    case "payment_intent.payment_failed": {
      // Only final once the payment was processing (a returned bank debit):
      // the donor's page is closed by then. A declined card stays PENDING,
      // because the donor can still try again on the open page.
      await tx.donation.updateMany({
        where: {
          stripePaymentIntentId: event.data.object.id,
          status: "PROCESSING",
        },
        data: { status: "FAILED" },
      });
      return;
    }
    case "payment_intent.canceled": {
      // A declined card is not final (the donor can retry); canceling is.
      await tx.donation.updateMany({
        where: {
          stripePaymentIntentId: event.data.object.id,
          status: { in: ["PENDING", "PROCESSING"] },
        },
        data: { status: "FAILED" },
      });
      return;
    }
    case "charge.refunded": {
      const charge = event.data.object;
      const donation = await findDonation(
        tx,
        idOf(charge.payment_intent),
        charge.metadata.donationId,
      );
      if (!donation) return;
      await tx.donation.update({
        where: { id: donation.id },
        data: {
          refundedCents: Math.max(
            donation.refundedCents,
            charge.amount_refunded,
          ),
          ...(charge.refunded ? { status: "REFUNDED" as const } : {}),
        },
      });
      return;
    }
    case "charge.dispute.created":
    case "charge.dispute.closed": {
      const dispute = event.data.object;
      const donation = await findDonation(tx, idOf(dispute.payment_intent));
      if (!donation) return;
      if (event.type === "charge.dispute.created") {
        await tx.donation.updateMany({
          where: {
            id: donation.id,
            status: { in: ["PENDING", "PROCESSING", "PAID"] },
          },
          data: { status: "DISPUTED" },
        });
      } else if (dispute.status === "lost") {
        await tx.donation.update({
          where: { id: donation.id },
          data: { status: "REFUNDED", refundedCents: dispute.amount },
        });
      } else {
        await tx.donation.updateMany({
          where: { id: donation.id, status: "DISPUTED" },
          data: { status: "PAID" },
        });
      }
      return;
    }
  }
}

/**
 * Deletes event IDs older than 30 days. Stripe stops retrying an event after
 * 3 days, so these can no longer arrive twice.
 */
export async function pruneProcessedEvents() {
  const { count } = await db().processedStripeEvent.deleteMany({
    where: { processedAt: { lt: new Date(Date.now() - 30 * 86_400_000) } },
  });
  return count;
}

/**
 * Applies a verified Stripe event once. The event ID, the donation change and
 * the receipt job commit together, so a failure leaves nothing half done.
 */
export async function handleStripeEvent(event: Stripe.Event) {
  // Start the queue before holding a database transaction open.
  await queue();
  return db().$transaction(async (tx) => {
    const { count } = await tx.processedStripeEvent.createMany({
      data: [{ id: event.id, type: event.type }],
      skipDuplicates: true,
    });
    if (!count) return "duplicate" as const;
    await apply(tx, event);
    return "processed" as const;
  });
}
