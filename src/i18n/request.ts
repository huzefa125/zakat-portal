import { locale as rootLocale } from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  // An explicit locale (emails, receipts) wins over the URL segment.
  if (!locale) {
    const param = await rootLocale();
    if (!hasLocale(routing.locales, param)) notFound();
    locale = param;
  }

  return {
    locale,
    timeZone: "America/New_York",
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
