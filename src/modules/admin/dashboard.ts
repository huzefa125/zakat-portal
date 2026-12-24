import type { DonationStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { localized } from "@/modules/campaigns";
import {
  CATEGORY_LABELS,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";
import { requireAdmin } from "./access";
import { paidOutByFund } from "@/modules/payouts/balances";
import { FUND_LABELS, FUNDS, fundOf, type Fund } from "./funds";

const DAY = 24 * 60 * 60 * 1000;

/** Days of history the trend chart can show. */
export const TREND_DAYS = 90;

/** Gift-size buckets, in dollars: [label, lower bound, upper bound). */
const SIZE_BUCKETS = [
  ["Under $25", 0, 25],
  ["$25-49", 25, 50],
  ["$50-99", 50, 100],
  ["$100-249", 100, 250],
  ["$250-499", 250, 500],
  ["$500+", 500, Infinity],
] as const;

/** Lower edges in cents, for SQL width_bucket. */
const SIZE_EDGES = SIZE_BUCKETS.map(([, low]) => low * 100);

const LANGUAGE_LABEL: Record<string, string> = {
  en: "English",
  ur: "Urdu",
  ar: "Arabic",
};

const net = (sum: {
  amountCents: number | null;
  refundedCents: number | null;
}) => (sum.amountCents ?? 0) - (sum.refundedCents ?? 0);

/** Everything the dashboard shows. Money is paid gifts, net of refunds. */
export async function dashboardStats() {
  await requireAdmin("donations.view");
  const now = Date.now();
  const since30 = new Date(now - 30 * DAY);
  const since60 = new Date(now - 60 * DAY);
  const trendStart = new Date(
    Date.UTC(
      new Date(now).getUTCFullYear(),
      new Date(now).getUTCMonth(),
      new Date(now).getUTCDate() - (TREND_DAYS - 1),
    ),
  );

  const [
    paid,
    paid30,
    paidPrev30,
    donors,
    repeat,
    newDonors30,
    byStatus,
    refunded,
    topRaw,
    daily,
    byLanguage,
    byGuest,
    sizes,
    waitingReceipts,
    recent,
  ] = await Promise.all([
    db().donation.aggregate({
      where: { status: "PAID" },
      _sum: { amountCents: true, refundedCents: true, feeCoveredCents: true },
      _count: true,
    }),
    db().donation.aggregate({
      where: { status: "PAID", paidAt: { gte: since30 } },
      _sum: { amountCents: true, refundedCents: true },
      _count: true,
    }),
    db().donation.aggregate({
      where: { status: "PAID", paidAt: { gte: since60, lt: since30 } },
      _sum: { amountCents: true, refundedCents: true },
      _count: true,
    }),
    db().$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT "donorId") AS count
      FROM "Donation" WHERE status = 'PAID'
    `,
    db().$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count FROM (
        SELECT "donorId" FROM "Donation" WHERE status = 'PAID'
        GROUP BY "donorId" HAVING COUNT(*) > 1
      ) AS r
    `,
    db().$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(*) AS count FROM (
        SELECT "donorId" FROM "Donation" WHERE status = 'PAID'
        GROUP BY "donorId" HAVING MIN("paidAt") >= ${since30}
      ) AS n
    `,
    db().donation.groupBy({ by: ["status"], _count: true }),
    db().donation.aggregate({
      where: { refundedCents: { gt: 0 } },
      _sum: { refundedCents: true },
    }),
    db().donation.groupBy({
      by: ["campaignId"],
      where: { status: "PAID" },
      _sum: { amountCents: true, refundedCents: true },
      _count: true,
      orderBy: { _sum: { amountCents: "desc" } },
      take: 6,
    }),
    db().$queryRaw<{ day: Date; cents: bigint; gifts: bigint }[]>`
      SELECT date_trunc('day', "paidAt" AT TIME ZONE 'UTC') AS day,
             SUM("amountCents" - "refundedCents") AS cents,
             COUNT(*) AS gifts
      FROM "Donation"
      WHERE status = 'PAID' AND "paidAt" >= ${trendStart}
      GROUP BY 1 ORDER BY 1
    `,
    db().donation.groupBy({
      by: ["language"],
      where: { status: "PAID" },
      _sum: { amountCents: true, refundedCents: true },
      _count: true,
    }),
    db().donation.groupBy({
      by: ["isGuest"],
      where: { status: "PAID" },
      _sum: { amountCents: true, refundedCents: true },
      _count: true,
    }),
    db().$queryRaw<{ bucket: number; gifts: bigint }[]>`
      SELECT width_bucket("amountCents", ${SIZE_EDGES}::int[]) AS bucket,
             COUNT(*) AS gifts
      FROM "Donation" WHERE status = 'PAID'
      GROUP BY 1
    `,
    db().donation.count({ where: { status: "PAID", receiptSentAt: null } }),
    db().donation.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
      select: {
        id: true,
        donorName: true,
        amountCents: true,
        status: true,
        createdAt: true,
        campaign: { select: { title: true } },
      },
    }),
  ]);

  const ids = topRaw.flatMap((row) => (row.campaignId ? [row.campaignId] : []));
  const campaigns = await db().campaign.findMany({
    where: { id: { in: ids } },
    select: { id: true, title: true },
  });
  const titleOf = new Map(
    campaigns.map((c) => [c.id, localized(c.title, "en")]),
  );

  const counts = Object.fromEntries(
    byStatus.map((row) => [row.status, row._count]),
  ) as Partial<Record<DonationStatus, number>>;

  // One point per day, including days with no gifts.
  const byDay = new Map(
    daily.map((row) => [row.day.toISOString().slice(0, 10), row]),
  );
  const trend = Array.from({ length: TREND_DAYS }, (_, i) => {
    const date = new Date(trendStart.getTime() + i * DAY)
      .toISOString()
      .slice(0, 10);
    const row = byDay.get(date);
    return {
      date,
      raised: Number(row?.cents ?? 0) / 100,
      gifts: Number(row?.gifts ?? 0),
    };
  });

  // width_bucket gives 1 for the first edge and up, 0 below it.
  const sizeCount = new Map(sizes.map((r) => [r.bucket, Number(r.gifts)]));
  const giftSizes = SIZE_BUCKETS.map(([label], i) => ({
    label,
    gifts:
      (sizeCount.get(i + 1) ?? 0) + (i === 0 ? (sizeCount.get(0) ?? 0) : 0),
  }));

  const raisedCents = net(paid._sum);
  const raised30Cents = net(paid30._sum);
  const prev30Cents = net(paidPrev30._sum);
  const donorCount = Number(donors[0].count);
  const finished = (counts.PAID ?? 0) + (counts.FAILED ?? 0);

  return {
    raisedCents,
    paidCount: paid._count,
    feesCoveredCents: paid._sum.feeCoveredCents ?? 0,
    raised30Cents,
    paid30Count: paid30._count,
    /** Change against the 30 days before; null when there is nothing to compare. */
    change30:
      prev30Cents > 0 ? (raised30Cents - prev30Cents) / prev30Cents : null,
    averageCents: paid._count ? Math.round(raisedCents / paid._count) : 0,
    donorCount,
    repeatDonors: Number(repeat[0].count),
    newDonors30: Number(newDonors30[0].count),
    successRate: finished ? (counts.PAID ?? 0) / finished : null,
    refundedCents: refunded._sum.refundedCents ?? 0,
    waitingReceipts,
    counts,
    trend,
    giftSizes,
    topCampaigns: topRaw.map((row) => ({
      title: row.campaignId
        ? (titleOf.get(row.campaignId) ?? "Removed campaign")
        : "General fund",
      raised: net(row._sum) / 100,
      gifts: row._count,
    })),
    byLanguage: byLanguage.map((row) => ({
      label: LANGUAGE_LABEL[row.language] ?? row.language,
      raised: net(row._sum) / 100,
      gifts: row._count,
    })),
    byDonorType: byGuest.map((row) => ({
      label: row.isGuest ? "Guest" : "Account",
      raised: net(row._sum) / 100,
      gifts: row._count,
    })),
    recent: recent.map((row) => ({
      id: row.id,
      donorName: row.donorName,
      amountCents: row.amountCents,
      status: row.status,
      createdAt: row.createdAt,
      campaignTitle: row.campaign
        ? localized(row.campaign.title, "en")
        : "General fund",
    })),
  };
}

export type DashboardStats = Awaited<ReturnType<typeof dashboardStats>>;

/**
 * Paid giving per fund (Zakat, Sadaqah, fixed-price gifts), net of refunds,
 * every fund in order. Funds with no gifts show zero, except "Not marked",
 * which is left out once no gift needs it.
 */
export async function fundTotals() {
  await requireAdmin("donations.view");
  const rows = await db().donation.groupBy({
    by: ["purpose", "giftType"],
    where: { status: "PAID" },
    _sum: { amountCents: true, refundedCents: true },
    _count: true,
  });
  const totals = new Map<Fund, { cents: number; gifts: number }>(
    FUNDS.map((fund) => [fund, { cents: 0, gifts: 0 }]),
  );
  for (const row of rows) {
    const total = totals.get(fundOf(row))!;
    total.cents += net(row._sum);
    total.gifts += row._count;
  }
  const paidOut = await paidOutByFund();
  return FUNDS.filter(
    (fund) => fund !== "UNMARKED" || totals.get(fund)!.gifts > 0,
  ).map((fund) => ({
    key: fund,
    label: FUND_LABELS[fund],
    ...totals.get(fund)!,
    paidOutCents: fund === "UNMARKED" ? 0 : (paidOut.get(fund) ?? 0),
  }));
}

/**
 * Paid giving per zakat category, net of refunds: every category in order,
 * then gifts with none (general gifts where the donor did not choose).
 */
export async function categoryTotals() {
  await requireAdmin("donations.view");
  const rows = await db().donation.groupBy({
    by: ["category"],
    where: { status: "PAID" },
    _sum: { amountCents: true, refundedCents: true },
    _count: true,
  });
  const byKey = new Map(rows.map((r) => [r.category ?? "NONE", r]));
  return [...ZAKAT_CATEGORIES, "NONE" as const].map((key) => {
    const row = byKey.get(key);
    return {
      key,
      label: key === "NONE" ? "Not chosen" : CATEGORY_LABELS[key],
      cents: row ? net(row._sum) : 0,
      gifts: row?._count ?? 0,
    };
  });
}
