/**
 * Extra amount that makes the organisation receive the full gift after the
 * card fee (percentage of the total charged, plus a fixed part).
 */
export function coverFeeCents(
  amountCents: number,
  percentBps: number,
  fixedCents: number,
): number {
  const total = Math.ceil(
    ((amountCents + fixedCents) * 10_000) / (10_000 - percentBps),
  );
  return total - amountCents;
}
