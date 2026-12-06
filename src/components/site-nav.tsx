import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { AccountLink } from "./account-link";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";

export function SiteNav() {
  const t = useTranslations("Meta");
  const nav = useTranslations("Nav");

  return (
    <header className="bg-sand/95 sticky top-0 z-20 backdrop-blur">
      <nav className="container-page flex flex-wrap items-center gap-x-4 gap-y-3 py-4 text-[13px] font-semibold tracking-wide uppercase lg:gap-x-7">
        <Link href="/" className="me-auto flex items-center gap-2.5 text-base">
          <Logo className="size-12" />
          <span className="max-sm:sr-only">{t("title")}</span>
        </Link>
        <div className="order-last flex w-full flex-wrap items-center gap-3 max-sm:text-[11px] max-sm:tracking-normal sm:gap-5 md:order-none md:me-auto md:w-auto">
          <Suspense>
            <NavLinks />
          </Suspense>
          <AccountLink />
        </div>
        <LanguageSwitcher />
        <Link href="/donate" className="btn-primary px-6 text-xs">
          {nav("donate")}
        </Link>
      </nav>
    </header>
  );
}
