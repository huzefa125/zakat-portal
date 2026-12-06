import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { allow } from "@/lib/rate-limit";

describe("rate limit", () => {
  it("says no, without throwing, once the limit is used up", async () => {
    const key = randomUUID();
    for (let i = 0; i < 6; i++)
      expect(await allow("authEmail", key)).toBe(true);
    expect(await allow("authEmail", key)).toBe(false);
  });
});
