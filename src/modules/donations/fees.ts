/** The fee settings a gift is priced with, in basis points and cents. */
export type FeeRates = {
  /** Card processing, as a share of the amount charged (290 = 2.9%). */
  percentBps: number;
  /** Card processing, fixed part per payment. */
  fixedCents: number;
  /** The platform's share of the amount charged. */
  platformBps: number;
};

/**
 * The fees taken from a payment, and what reaches the cause. The card fee is
 * an estimate: Stripe charges some cards (such as foreign ones) more.
 */
export function feesFrom(totalCents: number, rates: FeeRates) {
  if (totalCents <= 0) {
    return { stripeFeeCents: 0, platformFeeCents: 0, netCents: 0 };
  }
  const stripeFeeCents =
    Math.round((totalCents * rates.percentBps) / 10_000) + rates.fixedCents;
  const platformFeeCents = Math.round(
    (totalCents * rates.platformBps) / 10_000,
  );
  return {
    stripeFeeCents,
    platformFeeCents,
    netCents: totalCents - stripeFeeCents - platformFeeCents,
  };
}

/**
 * The amount to charge so that `netCents` reaches the cause after both fees.
 * Used for fixed-price gifts, whose fees are added on top.
 */
export function grossUp(netCents: number, rates: FeeRates) {
  const keep = 10_000 - rates.percentBps - rates.platformBps;
  if (keep <= 0) throw new Error("Fees of 100% or more cannot be added on top");
  let total = Math.ceil(((netCents + rates.fixedCents) * 10_000) / keep);
  // Rounding each fee can leave the cause a cent short.
  while (feesFrom(total, rates).netCents < netCents) total += 1;
  return total;
}
