import { describe, expect, it } from "vitest";
import { RULES } from "@/lib/input-rules";

/** How a browser checks an input's pattern attribute. */
const accepts = (name: keyof typeof RULES, value: string) =>
  new RegExp(`^(?:${RULES[name].pattern})$`, "v").test(value);

const cases: Record<keyof typeof RULES, { good: string[]; bad: string[] }> = {
  legalName: {
    good: ["Al-Noor Welfare Trust", "अल नूर ट्रस्ट", "مؤسسة النور"],
    bad: ["12", "--", "A"],
  },
  personName: { good: ["Asha Khan", "Li"], bad: ["1", "..."] },
  registrationNumber: {
    good: ["MH/2019/0123456", "E-12345 (Mumbai)", "Reg. 45"],
    bad: ["###", "ABCD", "/123", ""],
  },
  fcraNumber: {
    good: ["083781234", "083 781 234"],
    bad: ["12345678", "1234567890", "08378123A"],
  },
  phone: {
    good: ["+91 98765 43210", "(022) 2345-6789", "9876543210"],
    bad: ["12ab", "123", "+1234567890123456", "phone"],
  },
  website: {
    good: ["https://example.org", "http://my.trust.in/about"],
    bad: ["example.org", "https://localhost", "ftp://x.org"],
  },
  bankAccountNumber: {
    good: ["12345678901", "GB29 NWBK 6016 1331 9268 19", "1234-5678"],
    bad: ["123", "1234/5678", "12345678901234567890123456789012345"],
  },
  ifsc: {
    good: ["SBIN0000691", "sbin0000691"],
    bad: ["SBIN1000691", "SBIN000069", "BAD"],
  },
  routingNumber: { good: ["021000021"], bad: ["02100002", "02100002A"] },
  swift: {
    good: ["DEUTDEFF", "DEUTDEFF500", "deut deff"],
    bad: ["DEUTDE", "DEUTDEFF5", "DEUT-DEFF"],
  },
  goal: {
    good: ["25000", "25,000", "1500.50", "1"],
    bad: ["0", "0.00", "abc", "123456789", "10.555", "-5"],
  },
  goalOrZero: { good: ["0", "25,000.5"], bad: ["abc", "123456789"] },
  slug: {
    good: ["food-for-families", "eid2027"],
    bad: ["Food", "food--box", "-food", "food box"],
  },
};

describe("input format rules", () => {
  for (const [name, { good, bad }] of Object.entries(cases)) {
    it(`${name} accepts good values and refuses bad ones`, () => {
      for (const value of good)
        expect(accepts(name as keyof typeof RULES, value), value).toBe(true);
      for (const value of bad)
        expect(accepts(name as keyof typeof RULES, value), value).toBe(false);
    });
  }

  it("every rule has a message", () => {
    for (const r of Object.values(RULES))
      expect(r["data-invalid"].length).toBeGreaterThan(10);
  });
});
