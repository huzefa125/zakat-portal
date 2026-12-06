"use client";

import { Fragment } from "react";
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

  return links.map(({ key, href }, index) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Fragment key={key}>
        {index > 0 && !stacked && (
          <span
            aria-hidden="true"
            className="size-1 rounded-full bg-black/25"
          />
        )}
        <Link
          href={href}
          aria-current={active ? "page" : undefined}
          className={
            stacked
              ? "hover:bg-brand-50 aria-[current]:bg-lime/50 rounded-2xl px-4 py-2.5 text-lg"
              : "relative py-2 text-black/70 transition after:absolute after:inset-x-0 after:-bottom-[21px] after:h-0.5 after:rounded-full hover:text-black aria-[current]:text-black aria-[current]:after:bg-black"
          }
        >
          {t(key)}
        </Link>
      </Fragment>
    );
  });
}
