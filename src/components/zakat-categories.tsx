import {
  BookOpen,
  HandCoins,
  HeartHandshake,
  House,
  LayoutGrid,
  Luggage,
  Soup,
  Unlink,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { FilterTiles } from "@/components/filter-tiles";
import { Link } from "@/i18n/navigation";
import {
  categorySlug,
  ZAKAT_CATEGORIES,
  type ZakatCategory,
} from "@/modules/campaigns/categories";

/** The eight categories of Zakat, each opening its campaigns. */
export function CategoriesSection() {
  const t = useTranslations("Categories");
  return (
    <section className="container-page py-16">
      <div className="mb-10 max-w-2xl">
        <h2 className="text-3xl sm:text-4xl rtl:leading-normal">
          {t("heading")}
        </h2>
        <p className="mt-3 text-black/55">{t("intro")}</p>
      </div>
      <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {ZAKAT_CATEGORIES.map((key, i) => (
          <li key={key}>
            <Link
              href={`/campaigns?category=${categorySlug(key)}`}
              className="group flex h-full flex-col gap-3 border border-black/[0.08] bg-white p-5 transition hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgb(0_0_0/0.35)]"
            >
              <span className="bg-lime text-ink flex size-9 items-center justify-center rounded-full text-sm font-semibold">
                {i + 1}
              </span>
              <h3 className="text-xl">{t(`items.${key}.name`)}</h3>
              <p className="flex-1 text-sm text-black/60">
                {t(`items.${key}.text`)}
              </p>
              <span className="text-forest text-sm font-medium group-hover:underline">
                {t("browse")}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Icons for the eight categories, for the filter tiles. */
const CATEGORY_ICONS: Record<ZakatCategory, LucideIcon> = {
  FUQARA: Soup,
  MASAKIN: House,
  AMILIN: Users,
  MUALLAFAH: HeartHandshake,
  RIQAB: Unlink,
  GHARIMIN: HandCoins,
  FI_SABILILLAH: BookOpen,
  IBN_SABIL: Luggage,
};

/** Tiles above the campaign list: all, then one per category. */
export function CategoryFilter({ active }: { active: ZakatCategory | null }) {
  const t = useTranslations("Categories");
  return (
    <FilterTiles
      label={t("filter")}
      tiles={[
        {
          key: "all",
          href: "/campaigns",
          label: t("all"),
          icon: LayoutGrid,
          active: !active,
        },
        ...ZAKAT_CATEGORIES.map((key) => ({
          key,
          href: `/campaigns?category=${categorySlug(key)}`,
          label: t(`items.${key}.name`),
          icon: CATEGORY_ICONS[key],
          active: active === key,
        })),
      ]}
    />
  );
}
