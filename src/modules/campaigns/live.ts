import { db } from "@/lib/db";

/** How long a process trusts its list of live campaigns. */
const MAX_AGE_MS = 30_000;
/** An unknown slug reloads the list, at most this often (bots probe slugs). */
const MISS_RELOAD_MS = 2_000;

const state = globalThis as unknown as {
  liveSlugs?: { slugs: Set<string>; loadedAt: number };
  liveSlugsLoading?: Promise<void>;
};

function reload() {
  return (state.liveSlugsLoading ??= db()
    .campaign.findMany({ where: { isActive: true }, select: { slug: true } })
    .then((rows) => {
      state.liveSlugs = {
        slugs: new Set(rows.map((row) => row.slug)),
        loadedAt: Date.now(),
      };
    })
    .finally(() => {
      state.liveSlugsLoading = undefined;
    }));
}

/**
 * Whether a campaign page should be shown. The proxy calls it on every
 * campaign page view, to answer 404 before the page starts streaming (a
 * streamed page can no longer change its status).
 *
 * Each process keeps the set of live slugs in memory, so a page view costs
 * no database query. A newly published campaign is picked up at once: an
 * unknown slug reloads the set. An unpublished one can pass here for up to
 * MAX_AGE_MS; the page then finds no campaign and shows "not found" itself.
 */
export async function isCampaignLive(slug: string) {
  const age = state.liveSlugs ? Date.now() - state.liveSlugs.loadedAt : null;
  if (age === null || age > MAX_AGE_MS) {
    await reload();
  } else if (!state.liveSlugs!.slugs.has(slug) && age > MISS_RELOAD_MS) {
    await reload();
  }
  return state.liveSlugs?.slugs.has(slug) ?? false;
}
