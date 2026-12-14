import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { Link } from "@/i18n/navigation";
import { activeCampaignTypes } from "@/modules/campaigns/types";

/** Chips above the organizations' campaigns: all, then one per type. */
export async function CampaignTypeFilter({
  active,
}: {
  active: string | null;
}) {
  const t = await getTranslations("OrgCampaigns");
  const types = await activeCampaignTypes((await rootLocale()) as string);
  if (!types.length) return null;
  // The current choice looks like a pressed chip.
  const chip =
    "chip text-sm whitespace-nowrap aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-white";
  return (
    <nav aria-label={t("filter")} className="mb-8 flex flex-wrap gap-2">
      <Link
        href="/organization-campaigns"
        className={chip}
        aria-current={!active ? "page" : undefined}
      >
        {t("allTypes")}
      </Link>
      {types.map((type) => (
        <Link
          key={type.slug}
          href={`/organization-campaigns?type=${type.slug}`}
          className={chip}
          aria-current={active === type.slug ? "page" : undefined}
        >
          {type.name}
        </Link>
      ))}
    </nav>
  );
}
