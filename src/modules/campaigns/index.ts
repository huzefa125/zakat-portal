// Public interface of the campaigns module.
import { cacheLife } from "next/cache";
import { db } from "@/lib/db";

export type CampaignView = {
  slug: string;
  title: string;
  description: string;
  goalCents: number | null;
  raisedCents: number;
  gifts: number;
};

/** Per-language text, falling back to English when a language is empty. */
export function localized(value: unknown, locale: string) {
  const text = (value ?? {}) as Record<string, string | undefined>;
  return text[locale]?.trim() || text.en || "";
}

/** Paid gifts per campaign, less anything refunded. Covered fees don't count. */
export async function campaignTotals(campaignIds: string[]) {
  const rows = await db().donation.groupBy({
    by: ["campaignId"],
    where: { campaignId: { in: campaignIds }, status: "PAID" },
    _sum: { amountCents: true, refundedCents: true },
    _count: { _all: true },
  });
  return new Map(
    rows.map((row) => [
      row.campaignId,
      {
        raisedCents: Math.max(
          0,
          (row._sum.amountCents ?? 0) - (row._sum.refundedCents ?? 0),
        ),
        gifts: row._count._all,
      },
    ]),
  );
}

export async function listCampaigns(locale: string): Promise<CampaignView[]> {
  "use cache";
  cacheLife("minutes");
  const rows = await db().campaign.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
  });
  const totals = await campaignTotals(rows.map((row) => row.id));
  return rows.map((row) => ({
    slug: row.slug,
    title: localized(row.title, locale),
    description: localized(row.description, locale),
    goalCents: row.goalCents ?? null,
    raisedCents: totals.get(row.id)?.raisedCents ?? 0,
    gifts: totals.get(row.id)?.gifts ?? 0,
  }));
}

export async function getCampaign(slug: string, locale: string) {
  const campaigns = await listCampaigns(locale);
  return campaigns.find((campaign) => campaign.slug === slug) ?? null;
}
