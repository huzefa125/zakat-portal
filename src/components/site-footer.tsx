import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { localeNames, routing } from "@/i18n/routing";
import { Logo } from "./logo";

const give = [
  { key: "donate", href: "/donate" },
  { key: "campaigns", href: "/campaigns" },
  { key: "calculator", href: "/calculator" },
] as const;

export function SiteFooter() {
  const meta = useTranslations("Meta");
  const nav = useTranslations("Nav");
  const auth = useTranslations("Auth");
  const t = useTranslations("Footer");

  return (
    <footer className="bg-ink mt-auto text-white/70">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2.5 text-lg font-bold text-white">
            <Logo className="size-12 rounded-full bg-white p-1.5" />
            {meta("title")}
          </p>
          <p className="mt-4 max-w-sm text-sm">{t("about")}</p>
        </div>
        <div>
          <p className="font-semibold text-white">{t("give")}</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {give.map(({ key, href }) => (
              <li key={key}>
                <Link href={href} className="hover:text-white">
                  {nav(key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-white">{t("account")}</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            <li>
              <Link href="/login" className="hover:text-white">
                {auth("login")}
              </Link>
            </li>
            <li>
              <Link href="/signup" className="hover:text-white">
                {auth("signup")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap justify-between gap-3 py-5 text-xs">
          <p>{t("secure")}</p>
          <p className="flex gap-3">
            {routing.locales.map((locale) => (
              <span key={locale} lang={locale}>
                {localeNames[locale]}
              </span>
            ))}
          </p>
        </div>
      </div>
    </footer>
  );
}
