/**
 * Zakat on wealth, following the common standard: 2.5% of net zakatable
 * wealth held for one lunar year, when it is at least the nisab.
 *
 * Nisab: 20 dinars of gold = 87.48 g, or 200 dirhams of silver = 612.36 g
 * (the figures most bodies use; some use 85 g and 595 g).
 */
export const NISAB_GRAMS = { gold: 87.48, silver: 612.36 } as const;

export type NisabBasis = keyof typeof NISAB_GRAMS;

/** Gold purities people usually own, in carats (24 = pure). */
export const KARATS = [24, 22, 21, 18, 14, 10] as const;

export const ZAKAT_RATE = 0.025;

/** All amounts in one currency; prices per gram in that currency. */
export type ZakatInput = {
  cashHome: number;
  cashBank: number;
  goldGrams: number;
  goldKarat: number;
  silverGrams: number;
  investments: number;
  otherSavings: number;
  business: number;
  owedToYou: number;
  /** Debts and bills due now; subtracted. */
  debts: number;
  /** Price of 24 carat gold per gram. */
  goldPrice: number;
  silverPrice: number;
  nisabBasis: NisabBasis;
};

const cents = (amount: number) => Math.max(0, Math.round(amount * 100));

/** Every result in hundredths of the currency (cents, paise, pence). */
export function calculateZakat(v: ZakatInput) {
  const purity = Math.min(24, Math.max(0, v.goldKarat)) / 24;
  const goldCents = cents(v.goldGrams * purity * v.goldPrice);
  const silverCents = cents(v.silverGrams * v.silverPrice);
  const assetsCents =
    cents(v.cashHome) +
    cents(v.cashBank) +
    goldCents +
    silverCents +
    cents(v.investments) +
    cents(v.otherSavings) +
    cents(v.business) +
    cents(v.owedToYou);
  const netCents = Math.max(0, assetsCents - cents(v.debts));
  const price = v.nisabBasis === "gold" ? v.goldPrice : v.silverPrice;
  const nisabCents = cents(NISAB_GRAMS[v.nisabBasis] * price);
  // Without a price the nisab is unknown, so Zakat is shown on all wealth.
  const belowNisab = nisabCents > 0 && netCents < nisabCents;
  return {
    goldCents,
    silverCents,
    assetsCents,
    netCents,
    nisabCents,
    belowNisab,
    dueCents: belowNisab ? 0 : Math.round(netCents * ZAKAT_RATE),
  };
}
