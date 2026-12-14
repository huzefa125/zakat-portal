import { describe, expect, it } from "vitest";
import { calculateZakat, type ZakatInput } from "@/lib/zakat";

const none: ZakatInput = {
  cashHome: 0,
  cashBank: 0,
  goldGrams: 0,
  goldKarat: 24,
  silverGrams: 0,
  investments: 0,
  otherSavings: 0,
  business: 0,
  owedToYou: 0,
  debts: 0,
  goldPrice: 100,
  silverPrice: 1,
  nisabBasis: "silver",
};

describe("calculateZakat", () => {
  it("takes 2.5% of assets after debts", () => {
    const result = calculateZakat({ ...none, cashBank: 12_000, debts: 2_000 });
    expect(result.netCents).toBe(1_000_000);
    expect(result.dueCents).toBe(25_000);
  });

  it("values gold by weight and purity, silver by weight", () => {
    const result = calculateZakat({
      ...none,
      goldGrams: 48,
      goldKarat: 18,
      silverGrams: 500,
    });
    // 48 g of 18 carat = 36 g pure at 100 = 3,600; 500 g silver at 1 = 500.
    expect(result.goldCents).toBe(360_000);
    expect(result.silverCents).toBe(50_000);
    expect(result.dueCents).toBe(10_250);
  });

  it("uses 612.36 g of silver or 87.48 g of gold as the nisab", () => {
    expect(calculateZakat(none).nisabCents).toBe(61_236);
    expect(calculateZakat({ ...none, nisabBasis: "gold" }).nisabCents).toBe(
      874_800,
    );
  });

  it("is zero below the nisab and when debts exceed assets", () => {
    const small = { ...none, cashHome: 1_000 };
    expect(calculateZakat(small).dueCents).toBe(2_500);
    expect(calculateZakat({ ...small, nisabBasis: "gold" }).belowNisab).toBe(
      true,
    );
    expect(calculateZakat({ ...small, nisabBasis: "gold" }).dueCents).toBe(0);
    expect(
      calculateZakat({ ...none, cashHome: 100, debts: 900 }).dueCents,
    ).toBe(0);
  });

  it("still works without prices, on all wealth", () => {
    const result = calculateZakat({
      ...none,
      goldPrice: 0,
      silverPrice: 0,
      cashHome: 400,
    });
    expect(result.nisabCents).toBe(0);
    expect(result.dueCents).toBe(1_000);
  });
});
