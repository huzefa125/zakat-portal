export type ZakatInput = {
  cash: number;
  metals: number;
  investments: number;
  business: number;
  owedToYou: number;
  debts: number;
  /** Optional minimum wealth; below it no Zakat is due. */
  nisab: number;
};

/** Zakat is 2.5% of net zakatable wealth held for a lunar year. Values in dollars. */
export function calculateZakat(v: ZakatInput) {
  const assets = v.cash + v.metals + v.investments + v.business + v.owedToYou;
  const netCents = Math.max(0, Math.round((assets - v.debts) * 100));
  const belowNisab = v.nisab > 0 && netCents < Math.round(v.nisab * 100);
  return {
    netCents,
    belowNisab,
    dueCents: belowNisab ? 0 : Math.round(netCents * 0.025),
  };
}
