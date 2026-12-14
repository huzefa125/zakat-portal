import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { AccountLink } from "./account-link";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { NavMenu } from "./nav-menu";
import { NavShell } from "./nav-shell";

export function SiteNav() {
  const t = useTranslations("Meta");
  const nav = useTranslations("Nav");

  return (
    <NavShell>
      <nav className="container-page flex h-20 items-center gap-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-lg font-semibold tracking-tight"
        >
          {/* Over the dark hero photo, a white disc keeps the green emblem visible. */}
          <span className="flex size-11 items-center justify-center rounded-full transition group-data-over/nav:bg-white">
            <Logo className="size-9" />
          </span>
          <span className="max-sm:sr-only">{t("title")}</span>
        </Link>

        <div className="ms-4 flex items-center gap-6 text-[15px] whitespace-nowrap max-xl:hidden 2xl:ms-10 2xl:gap-8">
          <Suspense>
            <NavLinks />
          </Suspense>
        </div>

        <div className="ms-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <LanguageSwitcher />
          <span className="max-md:hidden">
            <AccountLink asPill />
          </span>
          <Link
            href="/donate"
            className="btn-primary group-data-over/nav:[--btn-fill:#fff] group-data-over/nav:[--btn-fill-text:var(--color-emerald-deep)] ms-2 h-11 px-7 whitespace-nowrap max-sm:hidden"
          >
            {nav("donate")}
          </Link>
          <span className="xl:hidden">
            <Suspense>
              <NavMenu />
            </Suspense>
          </span>
        </div>
      </nav>
    </NavShell>
  );
}
