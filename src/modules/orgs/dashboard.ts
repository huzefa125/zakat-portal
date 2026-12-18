import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { localized } from "@/modules/campaigns";
import { requireOrgMember } from "./access";

const GIVEN = ["PAID", "REFUNDED", "DISPUTED"] as const;

/** Each of the organization's campaigns with what it has raised (USD cents). */
async function campaignTotals(organizationId: string) {
  const [campaigns, rows] = await Promise.all([
    db().campaign.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        isActive: true,
        review: true,
        goalCents: true,
      },
    }),
    db().donation.groupBy({
      by: ["campaignId"],
      where: { campaign: { organizationId }, status: { in: [...GIVEN] } },
      _sum: { amountCents: true, refundedCents: true },
      _count: { _all: true },
    }),
  ]);
  const byId = new Map(rows.map((r) => [r.campaignId, r]));
  return campaigns.map((c) => {
    const r = byId.get(c.id);
    return {
      id: c.id,
      title: localized(c.title, "en"),
      isActive: c.isActive,
      review: c.review,
      goalCents: c.goalCents,
      gifts: r?._count._all ?? 0,
      raisedCents: (r?._sum.amountCents ?? 0) - (r?._sum.refundedCents ?? 0),
    };
  });
}

/** The portal's overview page. */
export async function orgOverview() {
  const user = await requireOrgMember();
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
  });
  const campaigns = await campaignTotals(org.id);
  return {
    user,
    org,
    campaigns,
    raisedCents: campaigns.reduce((sum, c) => sum + c.raisedCents, 0),
    gifts: campaigns.reduce((sum, c) => sum + c.gifts, 0),
  };
}

export const ORG_DONATION_SORTS = ["date", "donor", "amount"] as const;

export type OrgDonationFilters = ListParams<
  (typeof ORG_DONATION_SORTS)[number]
> & {
  q?: string;
  campaign?: string;
  from?: string;
  to?: string;
};

/** Reads the donations list's filters, sort and page from the URL. */
export function parseOrgDonationFilters(
  raw: Record<string, string | string[] | undefined>,
): OrgDonationFilters {
  const one = (key: string) => {
    const v = raw[key];
    const value = (Array.isArray(v) ? v[0] : v)?.trim();
    return value && value !== "all" ? value : undefined;
  };
  const day = (key: string) => {
    const v = one(key);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined;
  };
  const campaign = one("campaign");
  return {
    q: one("q")?.slice(0, 120),
    campaign: campaign && /^[\w-]{1,40}$/.test(campaign) ? campaign : undefined,
    from: day("from"),
    to: day("to"),
    ...parseListParams(raw, ORG_DONATION_SORTS, { sort: "date", dir: "desc" }),
  };
}

/** Gifts to the organization's campaigns, one page in the chosen order. */
export async function orgDonations(filters: OrgDonationFilters) {
  const user = await requireOrgMember();
  const paidAt = {
    ...(filters.from ? { gte: new Date(`${filters.from}T00:00:00Z`) } : {}),
    ...(filters.to ? { lte: new Date(`${filters.to}T23:59:59.999Z`) } : {}),
  };
  const where: Prisma.DonationWhereInput = {
    campaign: { organizationId: user.organizationId },
    status: { in: [...GIVEN] },
    ...(filters.campaign ? { campaignId: filters.campaign } : {}),
    ...(filters.from || filters.to ? { paidAt } : {}),
    ...(filters.q
      ? { donorName: { contains: filters.q, mode: "insensitive" as const } }
      : {}),
  };
  const dir = filters.dir;
  const orderBy: Prisma.DonationOrderByWithRelationInput[] =
    filters.sort === "donor"
      ? [{ donorName: dir }, { paidAt: "desc" }]
      : filters.sort === "amount"
        ? [{ amountCents: dir }, { paidAt: "desc" }]
        : [{ paidAt: { sort: dir, nulls: "last" } }, { createdAt: dir }];
  const [rows, total, campaigns] = await Promise.all([
    db().donation.findMany({
      where,
      orderBy,
      ...pageWindow(filters),
      include: { campaign: { select: { title: true } } },
    }),
    db().donation.count({ where }),
    db().campaign.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true },
    }),
  ]);
  return {
    total,
    pageCount: pageCountFor(total, filters.size),
    campaigns: campaigns.map((c) => ({
      id: c.id,
      title: localized(c.title, "en"),
    })),
    rows: rows.map((d) => ({
      id: d.id,
      paidAt: d.paidAt,
      donorName: d.donorName,
      campaign: d.campaign ? localized(d.campaign.title, "en") : "",
      amountCents: d.amountCents - d.refundedCents,
      /** What the organization is paid: the gift less card and platform fees. */
      receivesCents: Math.max(
        0,
        d.amountCents +
          d.feeCoveredCents -
          d.stripeFeeCents -
          d.platformFeeCents -
          d.refundedCents,
      ),
      status: d.status,
    })),
  };
}
