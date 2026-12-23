import type Stripe from "stripe";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  enqueueReceipt,
  enqueueRecurringNotice,
  enqueueStripeFee,
  queue,
} from "@/lib/queue";
import { getSettings } from "@/lib/settings";
import { feesFrom } from "./fees";
import { applySubscription } from "./recurring";
import {
  stripeRecurringGateway,
  type RecurringGateway,
  type SubscriptionState,
} from "./recurring-stripe";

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

/** The subscription a monthly invoice belongs to, or null for any other. */
function subscriptionOf(invoice: Stripe.Invoice) {
  return idOf(invoice.parent?.subscription_details?.subscription ?? null);
}

/** Read from Stripe before the transaction, so it holds no lock meanwhile. */
type Fetched = {
  /** The subscription as it is now, whatever order events arrive in. */
  subscription?: SubscriptionState;
  paymentIntentId?: string | null;
};

async function fetchFor(
  event: Stripe.Event,
  gateway: RecurringGateway,
): Promise<Fetched> {
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      return { subscription: await gateway.subscription(event.data.object.id) };
    case "checkout.session.completed": {
      const id = idOf(event.data.object.subscription);
      return id ? { subscription: await gateway.subscription(id) } : {};
    }
    case "invoice.paid": {
      const id = subscriptionOf(event.data.object);
      if (!id) return {};
      const [subscription, paymentIntentId] = await Promise.all([
        gateway.subscription(id),
        gateway.invoicePaymentIntent(event.data.object.id),
      ]);
      return { subscription, paymentIntentId };
    }
    case "invoice.payment_failed": {
      const id = subscriptionOf(event.data.object);
      return id ? { subscription: await gateway.subscription(id) } : {};
    }
    default:
      return {};
  }
}

/** Records one paid month of a monthly gift as a donation, once. */
async function recordMonthlyPayment(
  tx: Tx,
  invoice: Stripe.Invoice,
  paymentIntentId: string | null,
  eventCreated: number,
) {
  const subscriptionId = subscriptionOf(invoice);
  if (!subscriptionId || !invoice.amount_paid) return;
  if (invoice.currency !== "usd") {
    throw new Error(`Invoice ${invoice.id} is in ${invoice.currency}`);
  }
  const gift = await tx.recurringGift.findUnique({
    where: { stripeSubscriptionId: subscriptionId },
    include: { donor: true },
  });
  if (!gift) return;
  const seen = await tx.donation.findUnique({
    where: { stripeInvoiceId: invoice.id },
  });
  if (seen) return;

  // Fees come out of each month, at the rates in force when it is paid.
  const settings = await getSettings();
  const { stripeFeeCents, platformFeeCents } = feesFrom(invoice.amount_paid, {
    percentBps: settings.feePercentBps,
    fixedCents: settings.feeFixedCents,
    platformBps: settings.platformFeeBps,
  });
  const paidAt = invoice.status_transitions.paid_at ?? eventCreated;
  const donation = await tx.donation.create({
    data: {
      donorId: gift.donorId,
      donorName: gift.donor.name,
      checkoutId: `invoice:${invoice.id}`,
      amountCents: invoice.amount_paid,
      stripeFeeCents,
      platformFeeCents,
      status: "PAID",
      isGuest: false,
      language: gift.language,
      category: gift.category,
      purpose: gift.purpose,
      recurringGiftId: gift.id,
      stripeInvoiceId: invoice.id,
      stripePaymentIntentId: paymentIntentId,
      paidAt: new Date(paidAt * 1000),
    },
  });
  await enqueueReceipt(donation.id, tx);
  if (paymentIntentId) await enqueueStripeFee(donation.id, tx);
}

async function apply(tx: Tx, event: Stripe.Event, fetched: Fetched) {
  switch (event.type) {
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
    case "checkout.session.completed": {
      if (fetched.subscription) {
        await applySubscription(tx, fetched.subscription);
      }
      return;
    }
    case "invoice.paid": {
      // The subscription first, so a first payment links the gift.
      if (fetched.subscription) {
        await applySubscription(tx, fetched.subscription);
      }
      await recordMonthlyPayment(
        tx,
        event.data.object,
        fetched.paymentIntentId ?? null,
        event.created,
      );
      return;
    }
    case "invoice.payment_failed": {
      const invoice = event.data.object;
      if (fetched.subscription) {
        await applySubscription(tx, fetched.subscription);
      }
      // One email per month: Stripe retries for about two weeks. A first
      // payment fails on Stripe's page, where the donor sees it already.
      if (
        invoice.billing_reason === "subscription_create" ||
        invoice.attempt_count !== 1
      ) {
        return;
      }
      const subscriptionId = subscriptionOf(invoice);
      const gift = subscriptionId
        ? await tx.recurringGift.findUnique({
            where: { stripeSubscriptionId: subscriptionId },
          })
        : null;
      if (gift && gift.status !== "CANCELED") {
        await enqueueRecurringNotice({ giftId: gift.id, kind: "failed" }, tx);
      }
      return;
    }
    case "payment_intent.succeeded": {
      const intent = event.data.object;
      const donation = await findDonation(
        tx,
        intent.id,
        intent.metadata.donationId,
      );
      // A monthly payment is recorded from its invoice instead.
      if (!donation || donation.recurringGiftId) return;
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
 * Monthly gifts ask Stripe for the subscription first; tests pass a stand-in.
 */
export async function handleStripeEvent(
  event: Stripe.Event,
  gateway: RecurringGateway = stripeRecurringGateway,
) {
  // Start the queue and ask Stripe before holding a transaction open.
  await queue();
  const seen = await db().processedStripeEvent.findUnique({
    where: { id: event.id },
  });
  if (seen) return "duplicate" as const;
  const fetched = await fetchFor(event, gateway);
  return db().$transaction(async (tx) => {
    const { count } = await tx.processedStripeEvent.createMany({
      data: [{ id: event.id, type: event.type }],
      skipDuplicates: true,
    });
    if (!count) return "duplicate" as const;
    await apply(tx, event, fetched);
    return "processed" as const;
  });
}
