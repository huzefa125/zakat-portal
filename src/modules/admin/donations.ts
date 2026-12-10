import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { localized } from "@/modules/campaigns";
import { requireAdmin } from "./access";

export const PAGE_SIZE = 50;

export const donationStatuses = [
  "PENDING",
  "PROCESSING",
  "PAID",
  "FAILED",
  "REFUNDED",
  "DISPUTED",
] as const;

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .catch(undefined);

/**
 * Filters from the URL. Anything malformed is dropped rather than rejected,
 * so a hand-edited link still shows a list.
 */
export const donationFilters = z.object({
  status: z.enum(donationStatuses).optional().catch(undefined),
  /** A campaign id, or "general" for gifts to no campaign. */
  campaign: z.string().max(40).optional().catch(undefined),
  /** Donor name or email, a donation id, or a Stripe payment id. */
  q: z.string().trim().max(120).optional().catch(undefined),
  from: day,
  to: day,
  type: z.enum(["guest", "account"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(10_000).catch(1).default(1),
});

export type DonationFilters = z.infer<typeof donationFilters>;

/** Reads filters from Next.js searchParams (string or string[] values). */
export function parseDonationFilters(
  params: Record<string, string | string[] | undefined>,
): DonationFilters {
  const flat = Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      ((v) => (v && v !== "all" ? v : undefined))(
        Array.isArray(value) ? value[0] : value,
      ),
    ]),
  );
  return donationFilters.parse(flat);
}

function whereFor(filters: DonationFilters): Prisma.DonationWhereInput {
  const where: Prisma.DonationWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.campaign === "general") where.campaignId = null;
  else if (filters.campaign) where.campaignId = filters.campaign;
  if (filters.type) where.isGuest = filters.type === "guest";
  if (filters.from || filters.to) {
    where.createdAt = {
      // Whole days in UTC: "to" includes that entire day.
      ...(filters.from ? { gte: new Date(`${filters.from}T00:00:00Z`) } : {}),
      ...(filters.to
        ? { lt: new Date(Date.parse(`${filters.to}T00:00:00Z`) + 86_400_000) }
        : {}),
    };
  }
  if (filters.q) {
    const q = filters.q;
    where.OR = [
      { donorName: { contains: q, mode: "insensitive" } },
      { donor: { email: { contains: q.toLowerCase() } } },
      { id: q },
      { stripePaymentIntentId: q },
    ];
  }
  return where;
}

/** One page of donations matching the filters, newest first, with totals. */
export async function listDonations(filters: DonationFilters) {
  await requireAdmin();
  const where = whereFor(filters);

  const [rows, total, paidSum] = await Promise.all([
    db().donation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        createdAt: true,
        paidAt: true,
        donorName: true,
        amountCents: true,
        feeCoveredCents: true,
        refundedCents: true,
        status: true,
        isGuest: true,
        language: true,
        receiptSentAt: true,
        donor: { select: { email: true } },
        campaign: { select: { title: true } },
      },
    }),
    db().donation.count({ where }),
    db().donation.aggregate({
      where: { AND: [where, { status: "PAID" }] },
      _sum: { amountCents: true, refundedCents: true },
    }),
  ]);

  return {
    rows: rows.map(({ campaign, donor, ...row }) => ({
      ...row,
      email: donor.email,
      campaignTitle: campaign ? localized(campaign.title, "en") : null,
    })),
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    paidCents:
      (paidSum._sum.amountCents ?? 0) - (paidSum._sum.refundedCents ?? 0),
  };
}

/** Campaigns for the filter menu, active ones first. */
export async function campaignOptions() {
  await requireAdmin();
  const campaigns = await db().campaign.findMany({
    orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
    select: { id: true, title: true, isActive: true },
  });
  return campaigns.map((c) => ({
    id: c.id,
    title: localized(c.title, "en"),
    isActive: c.isActive,
  }));
}
