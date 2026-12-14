"use client";

import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const links = [
  { key: "home", href: "/" },
  { key: "campaigns", href: "/campaigns" },
  { key: "calculator", href: "/calculator" },
  { key: "contact", href: "/contact" },
] as const;

/** `stacked` lists the links down a menu panel instead of along the bar. */
export function NavLinks({ stacked = false }: { stacked?: boolean }) {
  const t = useTranslations("Nav");
  const pathname = usePathname();
  const className = stacked
    ? "hover:bg-brand-50 aria-[current]:text-emerald aria-[current]:bg-brand-50 rounded-none px-4 py-3 text-base font-medium"
    : "after:bg-gold group-data-over/nav:text-white/80 group-data-over/nav:hover:text-white group-data-over/nav:aria-[current]:text-white aria-[current]:text-emerald relative py-2 font-medium text-black/65 transition after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:scale-x-0 after:rounded-full after:transition hover:text-black hover:after:scale-x-100 aria-[current]:after:scale-x-100";

  return (
    <>
      {links.map(({ key, href }) => {
        const active =
          href === "/" ? pathname === "/" : pathname.startsWith(href);
        return (
          <Link
            key={key}
            href={href}
            aria-current={active ? "page" : undefined}
            className={className}
          >
            {t(key)}
          </Link>
        );
      })}
      {/* The organization portal has no language prefix. */}
      <NextLink href="/org/signup" className={className}>
        {t("registerOrg")}
      </NextLink>
    </>
  );
}
