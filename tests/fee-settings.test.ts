import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { saveFeeSettings } from "@/modules/admin/settings";

// The admin check reads the session; here every caller is an admin.
vi.mock("@/modules/admin/access", () => ({ requireAdmin: async () => ({}) }));

const form = (over: Record<string, string> = {}) => {
  const data = new FormData();
  const values = {
    platformFeeBps: "0.00",
    feePercentBps: "2.90",
    feeFixedCents: "0.30",
    fitrCents: "12.00",
    fidyaCents: "12.00",
    kaffarahMealCents: "12.00",
    ...over,
  };
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
};

beforeEach(async () => {
  await db().setting.deleteMany();
});

afterAll(async () => {
  await db().$disconnect();
});

describe("fee settings", () => {
  it("reports only what changed, for the audit log", async () => {
    expect(await saveFeeSettings(form())).toEqual({ changes: {} });
    expect(
      await saveFeeSettings(form({ platformFeeBps: "5", fitrCents: "15" })),
    ).toEqual({
      changes: {
        "Platform fee (%)": "0.00 → 5.00",
        "Zakat al-Fitr per person ($)": "12.00 → 15.00",
      },
    });
    const settings = await getSettings();
    expect(settings.platformFeeBps).toBe(500);
    expect(settings.fitrCents).toBe(1500);
  });

  it("refuses values out of range and saves nothing", async () => {
    expect(await saveFeeSettings(form({ platformFeeBps: "31" }))).toEqual({
      error: "Percentages must be between 0 and 30.",
    });
    expect(await saveFeeSettings(form({ fitrCents: "0" }))).toMatchObject({
      error: expect.stringContaining("Amounts must be between"),
    });
    expect(await saveFeeSettings(form({ fidyaCents: "" }))).toEqual({
      error: "Fill in every amount.",
    });
    expect(await db().setting.count()).toBe(0);
  });
});
