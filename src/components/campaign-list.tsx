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
}: {
  limit?: number;
  /** Only this category's campaigns. */
  category?: ZakatCategory | null;
  /** Only the site's own campaigns, or only organizations'. Default: all. */
  runBy?: "site" | "organizations";
  /** Only campaigns of this type (its slug). */
  type?: string | null;
}) {
  // Read at request time, so builds need no database.
  await connection();
  const t = await getTranslations(
    runBy === "organizations" ? "OrgCampaigns" : "Campaigns",
  );
  const locale = (await rootLocale()) as string;
  const campaigns = (await listCampaigns(locale))
    .filter((c) => !category || c.category === category)
    .filter((c) => !runBy || c.byOrganization === (runBy === "organizations"))
    .filter((c) => !type || c.type?.slug === type)
    .slice(0, limit);
  if (!campaigns.length) {
    const categories = await getTranslations("Categories");
    return (
      <p className="text-center">
        {type
          ? (await getTranslations("OrgCampaigns"))("noneOfType")
          : category
            ? categories("none")
            : t("empty")}
      </p>
    );
  }

  const single = campaigns.length === 1;
  return (
    <ul className={single ? "" : "grid gap-6 sm:grid-cols-2 lg:grid-cols-3"}>
      {campaigns.map((campaign) => (
        <li key={campaign.slug}>
          <CampaignCard campaign={campaign} locale={locale} wide={single} />
        </li>
      ))}
    </ul>
  );
}
