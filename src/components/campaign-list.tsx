import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { listCampaigns } from "@/modules/campaigns";
import type { ZakatCategory } from "@/modules/campaigns/categories";
import { CampaignCard } from "./campaign-card";

export async function CampaignList({
  limit,
  category,
}: {
  limit?: number;
  /** Only this category's campaigns. */
  category?: ZakatCategory | null;
}) {
  // Read at request time, so builds need no database.
  await connection();
  const t = await getTranslations("Campaigns");
  const locale = (await rootLocale()) as string;
  const campaigns = (await listCampaigns(locale))
    .filter((c) => !category || c.category === category)
    .slice(0, limit);
  if (!campaigns.length) {
    const categories = await getTranslations("Categories");
    return (
      <p className="text-center">
        {category ? categories("none") : t("empty")}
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
