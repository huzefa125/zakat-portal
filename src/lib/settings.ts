import { db } from "./db";

/** Values staff can change without a deploy, with the default used when unset. */
const defaults = {
  // 0 means every donor must log in, until a threshold is deliberately set.
  guestThresholdCents: 0,
  minDonationCents: 100,
  maxDonationCents: 10_000_000,
  feePercentBps: 290,
  feeFixedCents: 30,
  // The platform's share of every gift. Zero until an admin sets it.
  platformFeeBps: 0,
  // Fixed-price gifts, per person, missed fast and meal.
  fitrCents: 1200,
  fidyaCents: 1200,
  kaffarahMealCents: 1200,
};

export const SETTINGS_TAG = "settings";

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

/** Saves the given values. Callers validate them first. */
export async function saveSettings(values: Partial<Settings>) {
  await db().$transaction(
    Object.entries(values).map(([key, value]) =>
      db().setting.upsert({
        where: { key },
        create: { key, value },
        update: { value },
      }),
    ),
  );
}
