import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { open, seal } from "@/lib/secret-box";

describe("secret box", () => {
  beforeAll(() => {
    process.env.ORG_BANK_KEY = randomBytes(32).toString("base64");
  });

  it("round-trips and never stores the plain text", () => {
    const sealed = seal("000123456789");
    expect(sealed).not.toContain("000123456789");
    expect(open(sealed)).toBe("000123456789");
  });

  it("gives a different result each time", () => {
    expect(seal("same")).not.toBe(seal("same"));
  });

  it("refuses a changed value", () => {
    const [v, iv, tag, data] = seal("000123456789").split(".");
    const flipped = data.startsWith("A")
      ? `B${data.slice(1)}`
      : `A${data.slice(1)}`;
    expect(() => open([v, iv, tag, flipped].join("."))).toThrow();
  });

  it("refuses a missing or short key", () => {
    const key = process.env.ORG_BANK_KEY;
    process.env.ORG_BANK_KEY = "c2hvcnQ=";
    expect(() => seal("x")).toThrow(/ORG_BANK_KEY/);
    process.env.ORG_BANK_KEY = key;
  });
});
