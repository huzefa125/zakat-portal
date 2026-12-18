import { describe, expect, it } from "vitest";
import { formatUsd } from "@/lib/money";
import { feesFrom, grossUp } from "@/modules/donations/fees";
import { giftCents } from "@/modules/donations/gift-types";

const rates = { percentBps: 290, fixedCents: 30, platformBps: 500 };

describe("feesFrom", () => {
  it("takes the card and platform fees out of a $100 gift", () => {
    expect(feesFrom(10_000, rates)).toEqual({
      stripeFeeCents: 320,
      platformFeeCents: 500,
      netCents: 9180,
    });
  });

  it("takes nothing from nothing", () => {
    expect(feesFrom(0, rates).netCents).toBe(0);
  });
});

describe("grossUp", () => {
  it("leaves the cause the full amount after both fees, give or take a cent", () => {
    for (const platformBps of [0, 300, 500, 1000]) {
      const r = { ...rates, platformBps };
      for (const gift of [100, 999, 1200, 2500, 10_000, 123_457, 10_000_000]) {
        const total = grossUp(gift, r);
        const net = feesFrom(total, r).netCents;
        expect(net).toBeGreaterThanOrEqual(gift);
        expect(net - gift).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("giftCents", () => {
  const prices = { fitrCents: 1200, fidyaCents: 1200, kaffarahMealCents: 1200 };
  it("prices each fixed gift", () => {
    expect(giftCents("FITR", 4, prices)).toBe(4800);
    expect(giftCents("FIDYA", 3, prices)).toBe(3600);
    expect(giftCents("KAFFARAH_FAST", 1, prices)).toBe(72_000);
    expect(giftCents("KAFFARAH_OATH", 2, prices)).toBe(24_000);
  });
});

describe("formatUsd", () => {
  it("isolates the Urdu amount as left-to-right", () => {
    expect(formatUsd(25_000, "ur")).toBe("⁦$250.00⁩");
    expect(formatUsd(25_000, "en")).toBe("$250.00");
  });
});
