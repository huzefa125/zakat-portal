import { getSettings, saveSettings, type Settings } from "@/lib/settings";
import { requireAdmin } from "./access";

/** The settings on the "Fees and fixed gifts" page, with their limits. */
const FIELDS = {
  platformFeeBps: { kind: "percent", max: 3000 },
  feePercentBps: { kind: "percent", max: 1000 },
  feeFixedCents: { kind: "dollars", max: 500 },
  fitrCents: { kind: "dollars", max: 100_000, min: 1 },
  fidyaCents: { kind: "dollars", max: 100_000, min: 1 },
  kaffarahMealCents: { kind: "dollars", max: 100_000, min: 1 },
} as const;

export type FeeSettingKey = keyof typeof FIELDS;

export async function feeSettings() {
  await requireAdmin("donations.view");
  return getSettings();
}

/**
 * Reads the form: percentages like "2.9" and dollar amounts like "12.00",
 * stored as basis points and cents. Returns an error message, or null.
 */
export async function saveFeeSettings(form: FormData): Promise<string | null> {
  await requireAdmin("donations.manage");
  const values: Partial<Settings> = {};
  for (const [key, rule] of Object.entries(FIELDS) as [
    FeeSettingKey,
    (typeof FIELDS)[FeeSettingKey],
  ][]) {
    const text = String(form.get(key) ?? "").trim();
    const number = Number(text);
    if (!text || !Number.isFinite(number)) return "Fill in every amount.";
    const stored = Math.round(number * 100);
    const min = "min" in rule ? rule.min : 0;
    if (stored < min || stored > rule.max) {
      return rule.kind === "percent"
        ? `Percentages must be between 0 and ${rule.max / 100}.`
        : `Amounts must be between $${(min / 100).toFixed(2)} and $${(rule.max / 100).toFixed(2)}.`;
    }
    values[key] = stored;
  }
  if ((values.platformFeeBps ?? 0) + (values.feePercentBps ?? 0) >= 5000) {
    return "Together, the fees must stay under 50%.";
  }
  await saveSettings(values);
  return null;
}
