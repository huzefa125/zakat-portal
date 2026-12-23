import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { listCampaigns } from "@/modules/campaigns";
import type { ZakatCategory } from "@/modules/campaigns/categories";
import { CampaignCard } from "./campaign-card";

export async function CampaignList({
  limit,
  category,
  runBy,
  type,
  query,
  showCount = false,
}: {
  limit?: number;
  /** Only this category's campaigns. */
  category?: ZakatCategory | null;
  /** Only the site's own campaigns, or only organizations'. Default: all. */
  runBy?: "site" | "organizations";
  /** Only campaigns of this type (its slug). */
  type?: string | null;
  /** Only campaigns whose title, story or organization has these words. */
  query?: string | null;
  /** A "12 campaigns" line above the grid. */
  showCount?: boolean;
}) {
  // Read at request time, so builds need no database.
  await connection();
  const [t, org] = await Promise.all([
    getTranslations("Campaigns"),
    getTranslations("OrgCampaigns"),
  ]);
  const locale = (await rootLocale()) as string;
  const words = (query ?? "")
    .toLocaleLowerCase(locale)
    .split(/\s+/)
    .filter(Boolean);
  const campaigns = (await listCampaigns(locale))
    .filter((c) => !category || c.category === category)
    .filter((c) => !runBy || c.byOrganization === (runBy === "organizations"))
    .filter((c) => !type || c.type?.slug === type)
    .filter((c) => {
      if (!words.length) return true;
      const text = [c.title, c.description, c.organization?.name, c.type?.name]
        .join(" ")
        .toLocaleLowerCase(locale);
      return words.every((word) => text.includes(word));
    })
    .slice(0, limit);

  if (!campaigns.length) {
    const categories = await getTranslations("Categories");
    return (
      <p className="bg-canvas p-10 text-center text-black/60">
        {words.length
          ? t("noResults", { query: query ?? "" })
          : type
            ? org("noneOfType")
            : category
              ? categories("none")
              : runBy === "organizations"
                ? org("empty")
                : t("empty")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {showCount && (
        <p className="text-sm text-black/55">
          {t("count", { count: campaigns.length })}
        </p>
      )}
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {campaigns.map((campaign) => (
          <li key={campaign.slug}>
            <CampaignCard campaign={campaign} locale={locale} />
          </li>
        ))}
      </ul>
    </div>
  );
}
