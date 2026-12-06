"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

const links = [
  { key: "home", href: "/" },
  { key: "campaigns", href: "/campaigns" },
  { key: "calculator", href: "/calculator" },
] as const;

export function NavLinks() {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return links.map(({ key, href }) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return (
      <Link
        key={key}
        href={href}
        aria-current={active ? "page" : undefined}
        className="underline-offset-8 transition hover:underline aria-[current]:underline aria-[current]:decoration-2"
      >
        {t(key)}
      </Link>
    );
  });
}
