import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { localized } from "@/modules/campaigns";
import { ZAKAT_CATEGORIES } from "@/modules/campaigns/categories";
import { GIFT_TYPES } from "@/modules/donations/gift-types";
import { requireAdmin } from "./access";

/** Columns the donations table can be sorted by. */
export const DONATION_SORTS = ["date", "donor", "amount", "status"] as const;
export type DonationSort = (typeof DONATION_SORTS)[number];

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
  /** A zakat category, or "none" for gifts with no category. */
  category: z
    .enum([...ZAKAT_CATEGORIES, "none"])
    .optional()
    .catch(undefined),
  /** An organization id: its gifts only (the organization page links here). */
  org: z.string().max(40).optional().catch(undefined),
  /** Donor name or email, a donation id, or a Stripe payment id. */
  q: z.string().trim().max(120).optional().catch(undefined),
  from: day,
  to: day,
  type: z.enum(["guest", "account"]).optional().catch(undefined),
  /** A fixed-price gift type, "fixed" for any of them, or "none". */
  gift: z
    .enum([...GIFT_TYPES, "fixed", "none"])
    .optional()
    .catch(undefined),
});

export type DonationFilters = z.infer<typeof donationFilters> &
  ListParams<DonationSort>;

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
  return {
    ...donationFilters.parse(flat),
    ...parseListParams(params, DONATION_SORTS, { sort: "date", dir: "desc" }),
  };
}

export function orderFor({
  sort,
  dir,
}: DonationFilters): Prisma.DonationOrderByWithRelationInput[] {
  const newest = { createdAt: "desc" } as const;
  if (sort === "donor") return [{ donorName: dir }, newest];
  if (sort === "amount") return [{ amountCents: dir }, newest];
  if (sort === "status") return [{ status: dir }, newest];
  return [{ createdAt: dir }];
}

export function whereFor(filters: DonationFilters): Prisma.DonationWhereInput {
  const where: Prisma.DonationWhereInput = {};
  if (filters.status) where.status = filters.status;
  if (filters.campaign === "general") where.campaignId = null;
  else if (filters.campaign) where.campaignId = filters.campaign;
  if (filters.org) where.campaign = { organizationId: filters.org };
  if (filters.category === "none") where.category = null;
  else if (filters.category) where.category = filters.category;
  if (filters.type) where.isGuest = filters.type === "guest";
  if (filters.gift === "none") where.giftType = null;
  else if (filters.gift === "fixed") where.giftType = { not: null };
  else if (filters.gift) where.giftType = filters.gift;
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

/** One page of donations matching the filters, in the chosen order, with totals. */
export async function listDonations(filters: DonationFilters) {
  await requireAdmin("donations.view");
  const where = whereFor(filters);

  const [rows, total, paidSum] = await Promise.all([
    db().donation.findMany({
      where,
      orderBy: orderFor(filters),
      ...pageWindow(filters),
      select: {
        id: true,
        createdAt: true,
        paidAt: true,
        donorName: true,
        amountCents: true,
        feeCoveredCents: true,
        stripeFeeCents: true,
        stripeFeeRecordedAt: true,
        platformFeeCents: true,
        giftType: true,
        giftQuantity: true,
        refundedCents: true,
        status: true,
        isGuest: true,
        language: true,
        receiptSentAt: true,
        category: true,
        donor: { select: { email: true } },
        campaign: { select: { title: true } },
      },
    }),
    db().donation.count({ where }),
    db().donation.aggregate({
      where: { AND: [where, { status: "PAID" }] },
      _sum: {
        amountCents: true,
        refundedCents: true,
        platformFeeCents: true,
      },
    }),
  ]);

  return {
    rows: rows.map(({ campaign, donor, ...row }) => ({
      ...row,
      email: donor.email,
      campaignTitle: campaign ? localized(campaign.title, "en") : null,
    })),
    total,
    pageCount: pageCountFor(total, filters.size),
    paidCents:
      (paidSum._sum.amountCents ?? 0) - (paidSum._sum.refundedCents ?? 0),
    platformFeesCents: paidSum._sum.platformFeeCents ?? 0,
  };
}

/** Campaigns for the filter menu, active ones first. */
export async function campaignOptions() {
  await requireAdmin("donations.view");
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
