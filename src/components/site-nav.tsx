import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { Logo } from "./logo";
import { NavLinks } from "./nav-links";
import { NavMenu } from "./nav-menu";

export function SiteNav() {
  const t = useTranslations("Meta");
  const nav = useTranslations("Nav");

  return (
    <header className="sticky top-0 z-20 border-b border-black/5 bg-white/90 backdrop-blur">
      <nav className="container-page grid h-20 grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[1fr_auto_1fr]">
        <Link
          href="/"
          className="text-forest flex items-center gap-2 justify-self-start text-lg font-semibold"
        >
          <Logo className="size-10" />
          {t("title")}
        </Link>
        <div className="flex items-center gap-5 text-sm max-md:hidden">
          <Suspense>
            <NavLinks />
          </Suspense>
        </div>
        <div className="flex items-center gap-2 justify-self-end">
          <Link
            href="/donate"
            className="btn-primary px-5 py-2.5 max-sm:hidden"
          >
            {nav("donate")}
          </Link>
          <Suspense>
            <NavMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
