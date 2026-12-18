import { db } from "@/lib/db";
import { QUEUES } from "@/lib/queue";
import type { FeeLookup } from "./stripe";

/** Thrown while Stripe has not settled the fee, so the job tries again. */
export class FeeNotSettled extends Error {}

/**
 * Replaces a paid donation's estimated card fee with Stripe's actual fee.
 * Safe to run twice: a recorded fee is left alone.
 */
export async function recordStripeFee(donationId: string, lookup: FeeLookup) {
  const donation = await db().donation.findUnique({
    where: { id: donationId },
    select: { stripePaymentIntentId: true, stripeFeeRecordedAt: true },
  });
  if (!donation?.stripePaymentIntentId || donation.stripeFeeRecordedAt) {
    return "skipped" as const;
  }
  const feeCents = await lookup(donation.stripePaymentIntentId);
  if (feeCents === null) {
    throw new FeeNotSettled(`Stripe fee not settled yet for ${donationId}`);
  }
  await db().donation.updateMany({
    where: { id: donationId, stripeFeeRecordedAt: null },
    data: { stripeFeeCents: feeCents, stripeFeeRecordedAt: new Date() },
  });
  return "recorded" as const;
}

/** How far back the sweep looks for paid gifts without an actual fee. */
const SWEEP_DAYS = 90;

/**
 * Paid donations still on the estimated fee after an hour, with no fee job
 * waiting or running, so they are not queued twice.
 */
export async function unrecordedFeeIds() {
  const now = Date.now();
  const rows = await db().donation.findMany({
    where: {
      status: "PAID",
      stripeFeeRecordedAt: null,
      stripePaymentIntentId: { not: null },
      paidAt: {
        lt: new Date(now - 60 * 60 * 1000),
        gt: new Date(now - SWEEP_DAYS * 86_400_000),
      },
    },
    select: { id: true },
    take: 200,
  });
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const live = await db().$queryRaw<{ id: string }[]>`
    SELECT data->>'donationId' AS id FROM pgboss.job
    WHERE name = ${QUEUES.recordStripeFee}
      AND state IN ('created', 'retry', 'active')
      AND data->>'donationId' = ANY(${ids})`;
  const queued = new Set(live.map((row) => row.id));
  return ids.filter((id) => !queued.has(id));
}
