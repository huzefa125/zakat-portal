import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { AccountLink } from "./account-link";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { NavMenu } from "./nav-menu";

export function SiteNav() {
  const t = useTranslations("Meta");
  const nav = useTranslations("Nav");

  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-white/90 backdrop-blur">
      <nav className="container-page grid h-20 grid-cols-[1fr_auto] items-center gap-4 lg:grid-cols-[auto_1fr_auto]">
        <Link
          href="/"
          className="text-forest flex items-center gap-2 justify-self-start text-lg font-semibold"
        >
          <Logo className="size-10" />
          <span className="max-sm:sr-only">{t("title")}</span>
        </Link>
        <div className="flex items-center justify-center gap-5 text-sm max-lg:hidden">
          <Suspense>
            <NavLinks />
          </Suspense>
        </div>
        <div className="flex items-center gap-2 justify-self-end">
          <LanguageSwitcher />
          <span className="max-md:hidden">
            <AccountLink asPill />
          </span>
          <Link
            href="/donate"
            className="btn-primary h-10 px-5 py-0 max-sm:hidden"
          >
            {nav("donate")}
          </Link>
          <span className="lg:hidden">
            <Suspense>
              <NavMenu />
            </Suspense>
          </span>
        </div>
      </nav>
    </header>
  );
}
