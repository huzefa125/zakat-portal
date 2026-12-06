import { createTranslator, hasLocale } from "next-intl";
import { routing, type AppLocale } from "@/i18n/routing";
import en from "../../messages/en.json";

export function toLocale(value: unknown): AppLocale {
  return hasLocale(routing.locales, value) ? value : routing.defaultLocale;
}

/** Translations outside a page: emails, receipts and the worker. */
export async function translatorFor<N extends keyof typeof en>(
  locale: AppLocale,
  namespace: N,
) {
  const messages = (await import(`../../messages/${locale}.json`))
    .default as typeof en;
  return createTranslator({ locale, messages, namespace });
}
