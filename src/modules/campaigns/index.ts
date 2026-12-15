// Public interface of the campaigns module.
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";
import type { ZakatCategory } from "./categories";
import { CAMPAIGN_TYPES_TAG } from "./types";

// Pure helpers, also safe to import straight from ./categories in client
// components, which must not pull in the database code below.
export {
  CATEGORY_LABELS,
  categoryFromSlug,
  categorySlug,
  isZakatCategory,
  ZAKAT_CATEGORIES,
  type ZakatCategory,
} from "./categories";
export {
  activeCampaignTypes,
  CAMPAIGN_TYPES_TAG,
  isPickableType,
  typeFromSlug,
  type CampaignTypeOption,
} from "./types";
export { isCampaignLive } from "./live";

/** Cache tag on the public campaign list. */
export const CAMPAIGNS_TAG = "campaigns";

export type CampaignView = {
  slug: string;
  title: string;
  description: string;
  /** The chosen photo id, if any; see campaignImage. */
  imageId: string | null;
  goalCents: number | null;
  raisedCents: number;
  gifts: number;
  category: ZakatCategory | null;
  /** Run by a registered organization, not by the site itself. */
  byOrganization: boolean;
  /** The campaign's type ("Help a child"), if it has one that is shown. */
  type: { slug: string; name: string } | null;
  /** The organization running it; null for the site's own campaigns. */
  organization: { name: string; country: string } | null;
  /** When it was created (ISO time). */
  createdAt: string;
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
  // Admin edits expire this tag, so changes show at once.
  cacheTag(CAMPAIGNS_TAG, CAMPAIGN_TYPES_TAG);
  const rows = await db().campaign.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "desc" },
    include: {
      type: true,
      organization: { select: { name: true, country: true } },
    },
  });
  const totals = await campaignTotals(rows.map((row) => row.id));
  return rows.map((row) => ({
    slug: row.slug,
    title: localized(row.title, locale),
    description: localized(row.description, locale),
    imageId: row.imageId,
    goalCents: row.goalCents ?? null,
    category: row.category,
    byOrganization: row.organizationId !== null,
    type:
      row.type && row.type.isActive
        ? { slug: row.type.slug, name: localized(row.type.name, locale) }
        : null,
    organization: row.organization,
    createdAt: row.createdAt.toISOString(),
    raisedCents: totals.get(row.id)?.raisedCents ?? 0,
    gifts: totals.get(row.id)?.gifts ?? 0,
  }));
}

export async function getCampaign(slug: string, locale: string) {
  const campaigns = await listCampaigns(locale);
  return campaigns.find((campaign) => campaign.slug === slug) ?? null;
}
