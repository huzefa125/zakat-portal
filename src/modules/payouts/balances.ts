import type {
  PayoutFund,
  PayoutStatus,
  Prisma,
} from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { fundOf } from "@/modules/admin/funds";

type Client = Prisma.TransactionClient | ReturnType<typeof db>;

export const PAYOUT_FUNDS = [
  "ZAKAT",
  "SADAQAH",
  "FITR",
  "FIDYA",
  "KAFFARAH",
] as const satisfies readonly PayoutFund[];

export const PAYOUT_FUND_LABELS: Record<PayoutFund, string> = {
  ZAKAT: "Zakat",
  SADAQAH: "Sadaqah",
  FITR: "Zakat al-Fitr",
  FIDYA: "Fidya",
  KAFFARAH: "Kaffarah",
};

export const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  REQUESTED: "Waiting for first approval",
  FIRST_APPROVED: "Waiting for final approval",
  APPROVED: "Approved, transfer pending",
  PAID: "Paid",
  REJECTED: "Rejected",
  CANCELED: "Canceled",
};

/** Payouts that hold money: from the request until it is paid. */
export const HOLDING: PayoutStatus[] = [
  "REQUESTED",
  "FIRST_APPROVED",
  "APPROVED",
  "PAID",
];

export type FundBalance = {
  fund: PayoutFund;
  label: string;
  /** Paid gifts to the organization's campaigns, after fees and refunds. */
  raisedCents: number;
  /** Requested or approved, not paid yet. */
  pendingCents: number;
  paidCents: number;
  /** What can still be requested. Can go below zero after a refund. */
  availableCents: number;
};

/**
 * What an organization's campaigns raised in each fund, and how much of it
 * is requested, paid and still available. Disputed gifts are left out until
 * the dispute is settled. Gifts from before donors chose Zakat or Sadaqah
 * count as Sadaqah.
 */
export async function fundBalances(
  organizationId: string,
  client: Client = db(),
): Promise<FundBalance[]> {
  const [gifts, payouts] = await Promise.all([
    client.donation.groupBy({
      by: ["purpose", "giftType"],
      where: {
        campaign: { organizationId },
        status: { in: ["PAID", "REFUNDED"] },
      },
      _sum: {
        amountCents: true,
        feeCoveredCents: true,
        stripeFeeCents: true,
        platformFeeCents: true,
        refundedCents: true,
      },
    }),
    client.payout.groupBy({
      by: ["fund", "status"],
      where: { organizationId, status: { in: HOLDING } },
      _sum: { amountCents: true },
    }),
  ]);

  const raised = new Map<PayoutFund, number>();
  for (const row of gifts) {
    const fund = fundOf(row);
    const key: PayoutFund = fund === "UNMARKED" ? "SADAQAH" : fund;
    const s = row._sum;
    const net =
      (s.amountCents ?? 0) +
      (s.feeCoveredCents ?? 0) -
      (s.stripeFeeCents ?? 0) -
      (s.platformFeeCents ?? 0) -
      (s.refundedCents ?? 0);
    raised.set(key, (raised.get(key) ?? 0) + net);
  }

  return PAYOUT_FUNDS.map((fund) => {
    const sum = (paid: boolean) =>
      payouts
        .filter((p) => p.fund === fund && (p.status === "PAID") === paid)
        .reduce((total, p) => total + (p._sum.amountCents ?? 0), 0);
    const raisedCents = raised.get(fund) ?? 0;
    const pendingCents = sum(false);
    const paidCents = sum(true);
    return {
      fund,
      label: PAYOUT_FUND_LABELS[fund],
      raisedCents,
      pendingCents,
      paidCents,
      availableCents: raisedCents - pendingCents - paidCents,
    };
  });
}

/** Paid out per fund across all organizations, for the dashboard. */
export async function paidOutByFund() {
  const rows = await db().payout.groupBy({
    by: ["fund"],
    where: { status: "PAID" },
    _sum: { amountCents: true },
  });
  return new Map(rows.map((r) => [r.fund, r._sum.amountCents ?? 0]));
}
