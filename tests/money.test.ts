import { describe, expect, it } from "vitest";
import { formatUsd } from "@/lib/money";
import { coverFeeCents } from "@/modules/donations/fees";

describe("coverFeeCents", () => {
  it("leaves the organisation at least the full gift after the card fee", () => {
    for (const gift of [100, 999, 2500, 10_000, 123_457, 10_000_000]) {
      const total = gift + coverFeeCents(gift, 290, 30);
      const fee = Math.round(total * 0.029) + 30;
      expect(total - fee).toBeGreaterThanOrEqual(gift);
      expect(total - fee - gift).toBeLessThanOrEqual(1);
    }
  });
});

describe("formatUsd", () => {
  it("isolates the Urdu amount as left-to-right", () => {
    expect(formatUsd(25_000, "ur")).toBe("⁦$250.00⁩");
    expect(formatUsd(25_000, "en")).toBe("$250.00");
  });
});
