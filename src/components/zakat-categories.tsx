import { useTranslations } from "next-intl";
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

/** Chips above the campaign list: all, then one per category. */
export function CategoryFilter({ active }: { active: ZakatCategory | null }) {
  const t = useTranslations("Categories");
  // Underlined tabs; the current one is marked in gold.
  const chip = () =>
    "shrink-0 border-b-2 border-transparent pb-3 text-sm whitespace-nowrap text-black/60 transition hover:text-forest aria-[current=page]:border-gold aria-[current=page]:font-semibold aria-[current=page]:text-forest";
  return (
    <nav
      aria-label={t("filter")}
      className="mb-12 flex gap-6 overflow-x-auto shadow-[inset_0_-1px_0_rgb(0_0_0/0.1)] [scrollbar-width:none]"
    >
      <Link
        href="/campaigns"
        className={chip()}
        aria-current={!active ? "page" : undefined}
      >
        {t("all")}
      </Link>
      {ZAKAT_CATEGORIES.map((key) => (
        <Link
          key={key}
          href={`/campaigns?category=${categorySlug(key)}`}
          className={chip()}
          aria-current={active === key ? "page" : undefined}
        >
          {t(`items.${key}.name`)}
        </Link>
      ))}
    </nav>
  );
}
