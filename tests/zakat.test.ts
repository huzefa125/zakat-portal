import { describe, expect, it } from "vitest";
import { calculateZakat } from "@/lib/zakat";

const none = {
  cash: 0,
  metals: 0,
  investments: 0,
  business: 0,
  owedToYou: 0,
  debts: 0,
  nisab: 0,
};

describe("calculateZakat", () => {
  it("takes 2.5% of assets after debts", () => {
    const result = calculateZakat({ ...none, cash: 12_000, debts: 2_000 });
    expect(result.dueCents).toBe(25_000);
  });

  it("is zero below the nisab and when debts exceed assets", () => {
    expect(calculateZakat({ ...none, cash: 100, nisab: 500 }).dueCents).toBe(0);
    expect(calculateZakat({ ...none, cash: 100, debts: 900 }).dueCents).toBe(0);
  });
});
