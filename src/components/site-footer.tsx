import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { localeNames, routing } from "@/i18n/routing";
import { Logo } from "./logo";

const give = [
  { key: "donate", href: "/donate" },
  { key: "zakatCampaigns", href: "/campaigns" },
  { key: "calculator", href: "/calculator" },
  { key: "campaigns", href: "/organization-campaigns" },
  { key: "contact", href: "/contact" },
] as const;

export function SiteFooter() {
  const meta = useTranslations("Meta");
  const nav = useTranslations("Nav");
  const auth = useTranslations("Auth");
  const t = useTranslations("Footer");

  return (
    <footer className="bg-forest mt-auto text-white/70">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <p className="flex items-center gap-2.5 text-xl text-white">
            <Logo className="size-12 rounded-full bg-white p-1" />
            {meta("title")}
          </p>
          <p className="mt-4 max-w-sm text-sm">{t("about")}</p>
        </div>
        <div>
          <p className="text-lime font-medium">{t("give")}</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            {give.map(({ key, href }) => (
              <li key={key}>
                <Link href={href} className="hover:text-lime">
                  {nav(key)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-lime font-medium">{t("account")}</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            <li>
              <Link href="/login" className="hover:text-lime">
                {auth("login")}
              </Link>
            </li>
            <li>
              <Link href="/signup" className="hover:text-lime">
                {auth("signup")}
              </Link>
            </li>
            <li>
              <Link href="/my-donations" className="hover:text-lime">
                {t("myDonations")}
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-lime font-medium">{t("orgs")}</p>
          <ul className="mt-4 flex flex-col gap-2 text-sm">
            <li>
              <NextLink href="/org/signup" className="hover:text-lime">
                {t("registerOrg")}
              </NextLink>
            </li>
            <li>
              <NextLink href="/org/login" className="hover:text-lime">
                {t("orgLogin")}
              </NextLink>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-wrap justify-between gap-3 py-5 text-xs">
          <p className="flex flex-wrap gap-x-5 gap-y-2">
            <span>{t("secure")}</span>
            <Link href="/privacy" className="hover:text-lime">
              {t("privacy")}
            </Link>
            <Link href="/terms" className="hover:text-lime">
              {t("terms")}
            </Link>
          </p>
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
