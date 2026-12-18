import type { AppLocale } from "@/i18n/routing";
import ar from "./ar";
import en from "./en";
import type { LegalContent } from "./types";
import ur from "./ur";

export { LEGAL_UPDATED, type LegalDoc } from "./types";

const content: Record<AppLocale, LegalContent> = { en, ur, ar };

export const legalContent = (locale: AppLocale) => content[locale];
