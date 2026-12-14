/** Left-to-right isolate and its closing mark. */
const LRI = "⁦";
const PDI = "⁩";

/**
 * Formats integer cents as US dollars in the given language.
 * Urdu writes "$250.00", which right-to-left text reorders to "250.00$",
 * so it is isolated as left-to-right. Arabic's format is already right-to-left.
 */
export function formatUsd(
  cents: number,
  locale: string,
  { whole = false } = {},
): string {
  return formatMoney(cents, "USD", locale, { whole });
}

/** Like formatUsd, for any currency code (amounts in hundredths). */
export function formatMoney(
  cents: number,
  currency: string,
  locale: string,
  { whole = false } = {},
): string {
  const text = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(cents / 100);
  return locale === "ur" ? `${LRI}${text}${PDI}` : text;
}
