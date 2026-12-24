import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { mailLayout } from "@/lib/mail-layout";
import { stripe } from "./stripe";

/** A successful Stripe payment, as the check needs it. */
export type StripePayment = {
  id: string;
  /** Collected, in US cents. */
  cents: number;
  refundedCents: number;
  /** Stripe's status: "succeeded" once the money is collected. */
  status: string;
  donationId?: string;
};

/** Reads payments from Stripe, so tests can stand in. */
export interface PaymentLedger {
  /** Every succeeded payment created in [from, to). */
  succeeded(from: Date, to: Date): Promise<StripePayment[]>;
  /** One payment, or null if Stripe has no such payment. */
  get(id: string): Promise<StripePayment | null>;
}

const fromIntent = (intent: {
  id: string;
  amount_received: number;
  status: string;
  metadata: Record<string, string>;
  latest_charge?: string | { amount_refunded: number } | null;
}): StripePayment => ({
  id: intent.id,
  cents: intent.amount_received,
  refundedCents:
    intent.latest_charge && typeof intent.latest_charge !== "string"
      ? intent.latest_charge.amount_refunded
      : 0,
  status: intent.status,
  donationId: intent.metadata.donationId,
});

export const stripeLedger: PaymentLedger = {
  async succeeded(from, to) {
    const found: StripePayment[] = [];
    const list = stripe().paymentIntents.list({
      created: {
        gte: Math.floor(from.getTime() / 1000),
        lt: Math.floor(to.getTime() / 1000),
      },
      limit: 100,
      expand: ["data.latest_charge"],
    });
    for await (const intent of list) {
      if (intent.status === "succeeded") found.push(fromIntent(intent));
    }
    return found;
  },
  async get(id) {
    try {
      return fromIntent(
        await stripe().paymentIntents.retrieve(id, {
          expand: ["latest_charge"],
        }),
      );
    } catch (error) {
      if ((error as { code?: string }).code === "resource_missing") return null;
      throw error;
    }
  },
};

export type Mismatch = {
  /** A donation ID, or the Stripe payment ID when we have no donation. */
  ref: string;
  problem: string;
};

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const COLLECTED = ["PAID", "REFUNDED", "DISPUTED"];

/**
 * Compares Stripe with our records for payments in [from, to): each
 * successful Stripe payment must be a paid donation for the same amount and
 * refund, and each donation paid in that time must be successful in Stripe.
 */
export async function reconcile(
  from: Date,
  to: Date,
  ledger: PaymentLedger = stripeLedger,
): Promise<{ checked: number; mismatches: Mismatch[] }> {
  const mismatches: Mismatch[] = [];
  const payments = await ledger.succeeded(from, to);
  const seen = new Set<string>();

  for (const payment of payments) {
    seen.add(payment.id);
    const donation = await db().donation.findFirst({
      where: {
        OR: [
          { stripePaymentIntentId: payment.id },
          ...(payment.donationId
            ? [{ id: payment.donationId, stripePaymentIntentId: null }]
            : []),
        ],
      },
      select: {
        id: true,
        status: true,
        amountCents: true,
        feeCoveredCents: true,
        refundedCents: true,
      },
    });
    if (!donation) {
      mismatches.push({
        ref: payment.id,
        problem: `Paid ${usd(payment.cents)} in Stripe, but there is no donation for it here.`,
      });
      continue;
    }
    if (!COLLECTED.includes(donation.status)) {
      mismatches.push({
        ref: donation.id,
        problem: `Paid in Stripe (${payment.id}), but marked ${donation.status} here.`,
      });
      continue;
    }
    const expected = donation.amountCents + donation.feeCoveredCents;
    if (payment.cents !== expected) {
      mismatches.push({
        ref: donation.id,
        problem: `Stripe collected ${usd(payment.cents)}, but the donation is for ${usd(expected)}.`,
      });
    }
    if (payment.refundedCents !== donation.refundedCents) {
      mismatches.push({
        ref: donation.id,
        problem: `Stripe refunded ${usd(payment.refundedCents)}, but ${usd(donation.refundedCents)} is recorded here.`,
      });
    }
  }

  // Paid here in this window: bank debits are often created days earlier,
  // so anything not in the list above is looked up on its own.
  const paidHere = await db().donation.findMany({
    where: {
      paidAt: { gte: from, lt: to },
      status: { in: ["PAID", "REFUNDED", "DISPUTED"] },
    },
    select: { id: true, stripePaymentIntentId: true },
  });
  for (const donation of paidHere) {
    const id = donation.stripePaymentIntentId;
    if (id && seen.has(id)) continue;
    if (!id) {
      mismatches.push({
        ref: donation.id,
        problem: "Marked paid here, but has no Stripe payment.",
      });
      continue;
    }
    const payment = await ledger.get(id);
    if (payment?.status !== "succeeded") {
      mismatches.push({
        ref: donation.id,
        problem: payment
          ? `Marked paid here, but Stripe says ${payment.status} (${id}).`
          : `Marked paid here, but Stripe has no payment ${id}.`,
      });
    }
  }

  return { checked: payments.length + paidHere.length, mismatches };
}

/** Yesterday in UTC: [start, end). */
export function yesterday(now = new Date()) {
  const end = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  return { from: new Date(end.getTime() - 86_400_000), to: end };
}

/**
 * The nightly job: checks yesterday and, when anything differs, emails the
 * admins who look after donations. Returns a line for the worker log.
 */
export async function nightlyReconcile(ledger: PaymentLedger = stripeLedger) {
  const { from, to } = yesterday();
  const day = from.toISOString().slice(0, 10);
  const { checked, mismatches } = await reconcile(from, to, ledger);
  if (!mismatches.length) return `${day}: ${checked} payments match Stripe`;

  const admins = await db().user.findMany({
    where: {
      OR: [
        { isSuperAdmin: true },
        { role: { permissions: { has: "donations.manage" } } },
      ],
    },
    select: { email: true },
  });
  if (admins.length) {
    const site = process.env.SITE_URL || "http://localhost:3000";
    await sendMail({
      to: admins.map((a) => a.email),
      subject: `[The Hope Good] ${mismatches.length} payments do not match Stripe (${day})`,
      ...mailLayout({
        heading: "Stripe and our records differ",
        paragraphs: [
          `The nightly check of ${day} (UTC) found ${mismatches.length} differences between Stripe and the donations recorded here. Look each one up in the admin panel and in the Stripe Dashboard.`,
        ],
        rows: mismatches.slice(0, 50).map((m) => [m.ref, m.problem]),
        note:
          mismatches.length > 50
            ? `Showing 50 of ${mismatches.length}. The rest are in the worker log.`
            : undefined,
        button: { label: "Open donations", url: `${site}/admin/donations` },
      }),
    });
  }
  for (const m of mismatches) console.warn(`reconcile ${m.ref}: ${m.problem}`);
  return `${day}: ${mismatches.length} of ${checked} payments differ from Stripe`;
}
