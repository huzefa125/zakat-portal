import {
  Baby,
  GraduationCap,
  Heart,
  HeartHandshake,
  House,
  Landmark,
  LayoutGrid,
  Siren,
  Stethoscope,
  Utensils,
  type LucideIcon,
} from "lucide-react";
import { getTranslations } from "next-intl/server";
import { locale as rootLocale } from "next/root-params";
import { activeCampaignTypes } from "@/modules/campaigns";
import { FilterTiles } from "./filter-tiles";

/** Icons for the usual types; a new type gets the hands. */
const TYPE_ICONS: Record<string, LucideIcon> = {
  "help-a-child": Baby,
  "orphan-care": Heart,
  education: GraduationCap,
  health: Stethoscope,
  "food-and-water": Utensils,
  "emergency-relief": Siren,
  shelter: House,
  community: Landmark,
};

/** Tiles above the organizations' campaigns: all, then one per type. */
export async function CampaignTypeFilter({
  active,
}: {
  active: string | null;
}) {
  const t = await getTranslations("OrgCampaigns");
  const types = await activeCampaignTypes((await rootLocale()) as string);
  if (!types.length) return null;
  return (
    <FilterTiles
      label={t("filter")}
      tiles={[
        {
          key: "all",
          href: "/organization-campaigns",
          label: t("allTypes"),
          icon: LayoutGrid,
          active: !active,
        },
        ...types.map((type) => ({
          key: type.slug,
          href: `/organization-campaigns?type=${type.slug}`,
          label: type.name,
          icon: TYPE_ICONS[type.slug] ?? HeartHandshake,
          active: active === type.slug,
        })),
      ]}
    />
  );
}
