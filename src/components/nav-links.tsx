"use client";

import { ArrowRight, Calculator, ChevronDown, HandHeart } from "lucide-react";
import NextLink from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { NavigationMenu } from "radix-ui";
import { Link, usePathname } from "@/i18n/navigation";

/** The pages under the "Zakat" menu, with an icon and a line about each. */
const zakatLinks = [
  {
    key: "zakatCampaigns",
    text: "zakatCampaignsText",
    href: "/campaigns",
    icon: HandHeart,
  },
  {
    key: "calculator",
    text: "calculatorText",
    href: "/calculator",
    icon: Calculator,
  },
] as const;

/** `stacked` lists the links down a menu panel instead of along the bar. */
export function NavLinks({ stacked = false }: { stacked?: boolean }) {
  const t = useTranslations("Nav");
  // The menu lays itself out left to right unless told otherwise.
  const dir = useLocale() === "en" ? "ltr" : "rtl";
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);
  const className = stacked
    ? "hover:bg-brand-50 aria-[current]:text-emerald aria-[current]:bg-brand-50 rounded-none px-4 py-3 text-base font-medium"
    : "after:bg-gold group-data-over/nav:text-white/80 group-data-over/nav:hover:text-white group-data-over/nav:aria-[current]:text-white aria-[current]:text-emerald relative py-2 font-medium text-black/65 transition after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:rounded-full after:transition hover:text-black hover:after:scale-x-100 aria-[current]:after:scale-x-100";

  const link = (key: "home" | "campaigns" | "contact", href: string) => (
    <Link
      href={href}
      aria-current={isActive(href) ? "page" : undefined}
      className={className}
    >
      {t(key)}
    </Link>
  );
  const zakatActive = zakatLinks.some((l) => isActive(l.href));

  return (
    <>
      {link("home", "/")}
      {stacked ? (
        <div role="group" aria-labelledby="nav-zakat" className="flex flex-col">
          <span
            id="nav-zakat"
            className="px-4 pt-3 pb-1 text-xs font-semibold tracking-wide text-black/50 uppercase"
          >
            {t("zakat")}
          </span>
          {zakatLinks.map(({ key, href, icon: Icon }) => (
            <Link
              key={key}
              href={href}
              aria-current={isActive(href) ? "page" : undefined}
              className={`${className} flex items-center gap-3`}
            >
              <Icon className="text-emerald size-4" aria-hidden />
              {t(key)}
            </Link>
          ))}
        </div>
      ) : (
        <NavigationMenu.Root dir={dir} delayDuration={80} className="relative">
          <NavigationMenu.List className="flex">
            <NavigationMenu.Item className="relative">
              <NavigationMenu.Trigger
                aria-current={zakatActive ? "page" : undefined}
                className={`${className} group/zakat flex cursor-pointer items-center gap-1 outline-none`}
              >
                {t("zakat")}
                <ChevronDown
                  className="size-4 transition-transform duration-200 group-data-[state=open]/zakat:rotate-180"
                  aria-hidden
                />
              </NavigationMenu.Trigger>
              <NavigationMenu.Content className="text-ink data-[motion^=from-]:animate-in data-[motion^=from-]:fade-in data-[motion^=from-]:slide-in-from-top-1 absolute start-0 top-full z-40 pt-4 whitespace-normal">
                <div className="grid w-[620px] grid-cols-[1fr_220px] overflow-hidden border border-black/[0.06] bg-white shadow-[0_30px_70px_-30px_rgb(0_0_0/0.45)]">
                  <ul className="flex flex-col gap-1 p-3">
                    {zakatLinks.map(({ key, text, href, icon: Icon }) => (
                      <li key={key}>
                        <NavigationMenu.Link asChild active={isActive(href)}>
                          <Link
                            href={href}
                            className="group/item hover:bg-brand-50 data-[active]:bg-brand-50 flex items-start gap-4 p-4 transition"
                          >
                            <span className="bg-brand-50 text-emerald group-hover/item:bg-emerald flex size-11 shrink-0 items-center justify-center rounded-full transition group-hover/item:text-white">
                              <Icon className="size-5" aria-hidden />
                            </span>
                            <span className="flex flex-col gap-1">
                              <span className="group-data-[active]/item:text-emerald font-semibold">
                                {t(key)}
                              </span>
                              <span className="text-sm leading-snug text-black/55">
                                {t(text)}
                              </span>
                            </span>
                          </Link>
                        </NavigationMenu.Link>
                      </li>
                    ))}
                  </ul>
                  <div className="bg-forest relative flex flex-col justify-between gap-6 overflow-hidden p-6 text-white">
                    {/* A soft gold glow in the corner. */}
                    <span
                      aria-hidden
                      className="bg-gold/30 absolute -end-12 -top-12 size-40 rounded-full blur-2xl"
                    />
                    <div className="relative flex flex-col gap-2">
                      <span className="text-lime text-4xl font-semibold">
                        2.5%
                      </span>
                      <p className="font-semibold">{t("featureTitle")}</p>
                      <p className="text-sm leading-snug text-white/70">
                        {t("featureText")}
                      </p>
                    </div>
                    <NavigationMenu.Link asChild>
                      <Link
                        href="/calculator"
                        className="text-lime relative inline-flex items-center gap-2 text-sm font-semibold hover:gap-3"
                      >
                        {t("featureCta")}
                        <ArrowRight
                          className="size-4 rtl:rotate-180"
                          aria-hidden
                        />
                      </Link>
                    </NavigationMenu.Link>
                  </div>
                </div>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      )}
      {link("campaigns", "/organization-campaigns")}
      {link("contact", "/contact")}
      {/* The organization portal has no language prefix. */}
      <NextLink href="/org/signup" className={className}>
        {t("registerOrg")}
      </NextLink>
    </>
  );
}
