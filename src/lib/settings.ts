import { db } from "./db";

/** Values staff can change without a deploy, with the default used when unset. */
const defaults = {
  // 0 means every donor must log in, until a threshold is deliberately set.
  guestThresholdCents: 0,
  minDonationCents: 100,
  maxDonationCents: 10_000_000,
  feePercentBps: 290,
  feeFixedCents: 30,
};

export type Settings = typeof defaults;

export async function getSettings(): Promise<Settings> {
  const rows = await db().setting.findMany({
    where: { key: { in: Object.keys(defaults) } },
  });
  const settings = { ...defaults };
  for (const row of rows) {
    const value = row.value;
    if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
      settings[row.key as keyof Settings] = value;
    }
  }
  return settings;
}
