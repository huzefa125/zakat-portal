import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/lib/db";

/** Cache tag on the public list of campaign types. */
export const CAMPAIGN_TYPES_TAG = "campaign-types";

export type CampaignTypeOption = { id: string; slug: string; name: string };

/** Per-language text, falling back to English. */
const nameIn = (value: unknown, locale: string) => {
  const text = (value ?? {}) as Record<string, string | undefined>;
  return text[locale]?.trim() || text.en || "";
};

/** Types shown to the public and offered on forms, in their set order. */
export async function activeCampaignTypes(
  locale: string,
): Promise<CampaignTypeOption[]> {
  "use cache";
  cacheLife("hours");
  // Admin edits expire this tag, so changes show at once.
  cacheTag(CAMPAIGN_TYPES_TAG);
  const rows = await db().campaignType.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: nameIn(r.name, locale),
  }));
}

/** The type a URL asks for (?type=help-a-child), if it is shown. */
export async function typeFromSlug(slug: unknown, locale: string) {
  if (typeof slug !== "string") return null;
  return (
    (await activeCampaignTypes(locale)).find((t) => t.slug === slug) ?? null
  );
}

/** True when an id names a type that can be picked. */
export async function isPickableType(id: string) {
  const row = await db().campaignType.findUnique({
    where: { id },
    select: { isActive: true },
  });
  return Boolean(row?.isActive);
}
