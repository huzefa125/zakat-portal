import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { listCampaigns, type CampaignView } from "@/modules/campaigns";
import type { ZakatCategory } from "@/modules/campaigns/categories";
import { CampaignCard } from "./campaign-card";

export async function CampaignList({
  limit,
  category,
  runBy,
  type,
  lead = false,
}: {
  /** Show the first campaign large, as the page's lead story. */
  lead?: boolean;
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

  // With `lead`, the first campaign is the lead story, the rest a grid below.
  // Otherwise a lone campaign is still shown wide, so it fills the row.
  const [first, ...rest] = campaigns;
  if (lead || !rest.length) {
    return (
      <div className="flex flex-col gap-16">
        <CampaignCard campaign={first} locale={locale} wide />
        {rest.length > 0 && <Grid campaigns={rest} locale={locale} divided />}
      </div>
    );
  }
  return <Grid campaigns={campaigns} locale={locale} />;
}

function Grid({
  campaigns,
  locale,
  divided = false,
}: {
  campaigns: CampaignView[];
  locale: string;
  /** A hairline above, under a lead story. */
  divided?: boolean;
}) {
  return (
    <ul
      className={`grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3 ${divided ? "border-t border-black/10 pt-12" : ""}`}
    >
      {campaigns.map((campaign) => (
        <li key={campaign.slug}>
          <CampaignCard campaign={campaign} locale={locale} />
        </li>
      ))}
    </ul>
  );
}
