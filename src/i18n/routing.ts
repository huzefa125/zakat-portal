import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "ur", "ar"],
  defaultLocale: "en",
  // One URL for every language. The choice is kept in a cookie; on a first
  // visit the browser's language is used. The proxy rewrites internally to
  // app/[locale], so pages are still prerendered once per language.
  localePrefix: "never",
  localeCookie: { name: "NEXT_LOCALE", maxAge: 60 * 60 * 24 * 365 },
  alternateLinks: false,
});

export type AppLocale = (typeof routing.locales)[number];

const rtlLocales: readonly AppLocale[] = ["ur", "ar"];

export function directionOf(locale: AppLocale): "ltr" | "rtl" {
  return rtlLocales.includes(locale) ? "rtl" : "ltr";
}

/** Each language's own name, for the language menu. */
export const localeNames: Record<AppLocale, string> = {
  en: "English",
  ur: "اردو",
  ar: "العربية",
};
