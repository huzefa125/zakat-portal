import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { Link } from "@/i18n/navigation";
import { activeCampaignTypes } from "@/modules/campaigns";

/** Chips above the organizations' campaigns: all, then one per type. */
export async function CampaignTypeFilter({
  active,
}: {
  active: string | null;
}) {
  const t = await getTranslations("OrgCampaigns");
  const types = await activeCampaignTypes((await rootLocale()) as string);
  if (!types.length) return null;
  // Underlined tabs; the current one is marked in gold.
  const chip =
    "shrink-0 border-b-2 border-transparent pb-3 text-sm whitespace-nowrap text-black/60 transition hover:text-forest aria-[current=page]:border-gold aria-[current=page]:font-semibold aria-[current=page]:text-forest";
  return (
    <nav
      aria-label={t("filter")}
      className="mb-12 flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_rgb(0_0_0/0.1)] [scrollbar-width:none]"
    >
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
