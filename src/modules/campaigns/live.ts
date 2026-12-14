import { db } from "@/lib/db";

/**
 * Whether a campaign page should be shown. Kept apart from the cached list so
 * the proxy can call it on every request and answer 404 before the page
 * starts streaming (a streamed page can no longer change its status).
 */
export async function isCampaignLive(slug: string) {
  const row = await db().campaign.findFirst({
    where: { slug, isActive: true },
    select: { id: true },
  });
  return row !== null;
}
