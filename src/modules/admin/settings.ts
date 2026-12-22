import { getSettings, saveSettings, type Settings } from "@/lib/settings";
import { requireAdmin } from "./access";

/** The settings on the "Fees and fixed gifts" page, with their limits. */
const FIELDS = {
  platformFeeBps: { kind: "percent", max: 3000, label: "Platform fee (%)" },
  feePercentBps: { kind: "percent", max: 1000, label: "Card fee (%)" },
  feeFixedCents: { kind: "dollars", max: 500, label: "Card fee, fixed ($)" },
  fitrCents: {
    kind: "dollars",
    max: 100_000,
    min: 1,
    label: "Zakat al-Fitr per person ($)",
  },
  fidyaCents: {
    kind: "dollars",
    max: 100_000,
    min: 1,
    label: "Fidya per fast ($)",
  },
  kaffarahMealCents: {
    kind: "dollars",
    max: 100_000,
    min: 1,
    label: "Kaffarah meal ($)",
  },
} as const;

/** For the audit log: each changed value as "old → new", by its label. */
export type FeeSettingChanges = Record<string, string>;

export type FeeSettingKey = keyof typeof FIELDS;

export async function feeSettings() {
  await requireAdmin("donations.view");
  return getSettings();
}

/**
 * Reads the form: percentages like "2.9" and dollar amounts like "12.00",
 * stored as basis points and cents. Returns an error message, or what
 * changed (empty when nothing did).
 */
export async function saveFeeSettings(
  form: FormData,
): Promise<{ error: string } | { changes: FeeSettingChanges }> {
  await requireAdmin("donations.manage");
  const values: Partial<Settings> = {};
  for (const [key, rule] of Object.entries(FIELDS) as [
    FeeSettingKey,
    (typeof FIELDS)[FeeSettingKey],
  ][]) {
    const text = String(form.get(key) ?? "").trim();
    const number = Number(text);
    if (!text || !Number.isFinite(number)) {
      return { error: "Fill in every amount." };
    }
    const stored = Math.round(number * 100);
    const min = "min" in rule ? rule.min : 0;
    if (stored < min || stored > rule.max) {
      return {
        error:
          rule.kind === "percent"
            ? `Percentages must be between 0 and ${rule.max / 100}.`
            : `Amounts must be between $${(min / 100).toFixed(2)} and $${(rule.max / 100).toFixed(2)}.`,
      };
    }
    values[key] = stored;
  }
  if ((values.platformFeeBps ?? 0) + (values.feePercentBps ?? 0) >= 5000) {
    return { error: "Together, the fees must stay under 50%." };
  }

  const before = await getSettings();
  const changes: FeeSettingChanges = {};
  for (const [key, value] of Object.entries(values) as [
    FeeSettingKey,
    number,
  ][]) {
    if (before[key] === value) continue;
    const show = (n: number) => (n / 100).toFixed(2);
    changes[FIELDS[key].label] = `${show(before[key])} → ${show(value)}`;
  }
  if (Object.keys(changes).length) await saveSettings(values);
  return { changes };
}
