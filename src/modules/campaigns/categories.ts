import type { ZakatCategory } from "@/generated/prisma/client";

/** The eight zakat categories (Quran 9:60), in the order the verse lists them. */
export const ZAKAT_CATEGORIES = [
  "FUQARA",
  "MASAKIN",
  "AMILIN",
  "MUALLAFAH",
  "RIQAB",
  "GHARIMIN",
  "FI_SABILILLAH",
  "IBN_SABIL",
] as const satisfies readonly ZakatCategory[];

export type { ZakatCategory };

/** How each category appears in web addresses, such as /campaigns?category=fuqara. */
const SLUGS: Record<ZakatCategory, string> = {
  FUQARA: "fuqara",
  MASAKIN: "masakin",
  AMILIN: "amilin",
  MUALLAFAH: "muallafah",
  RIQAB: "riqab",
  GHARIMIN: "gharimin",
  FI_SABILILLAH: "fi-sabilillah",
  IBN_SABIL: "ibn-sabil",
};

/** English names for the admin panel and organization portal. */
export const CATEGORY_LABELS: Record<ZakatCategory, string> = {
  FUQARA: "The poor (al-fuqara)",
  MASAKIN: "The needy (al-masakin)",
  AMILIN: "Zakat workers (al-amilin)",
  MUALLAFAH: "Hearts to be reconciled (al-muallafah)",
  RIQAB: "Freeing captives (fi al-riqab)",
  GHARIMIN: "People in debt (al-gharimin)",
  FI_SABILILLAH: "In the cause of Allah (fi sabilillah)",
  IBN_SABIL: "Stranded travellers (ibn al-sabil)",
};

export const categorySlug = (category: ZakatCategory) => SLUGS[category];

export function categoryFromSlug(slug: unknown): ZakatCategory | null {
  if (typeof slug !== "string") return null;
  const match = ZAKAT_CATEGORIES.find((c) => SLUGS[c] === slug);
  return match ?? null;
}

export function isZakatCategory(value: unknown): value is ZakatCategory {
  return ZAKAT_CATEGORIES.includes(value as ZakatCategory);
}
