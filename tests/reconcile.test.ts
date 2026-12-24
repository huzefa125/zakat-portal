import ExcelJS from "exceljs";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { PaymentLedger, StripePayment } from "@/modules/donations";
import { nightlyReconcile, reconcile, yesterday } from "@/modules/donations";
import { fundOf, fundTotals, parseDonationFilters } from "@/modules/admin";
import { donationsWorkbook } from "@/modules/admin/donations-export";

const sent: { to: string[]; subject: string }[] = [];
vi.mock("@/lib/mail", () => ({
  sendMail: async (message: { to: string[]; subject: string }) => {
    sent.push(message);
  },
}));
vi.mock("@/modules/admin/access", async (original) => ({
  ...(await original<typeof import("@/modules/admin/access")>()),
  requireAdmin: async () => ({}),
}));

const FROM = new Date("2026-03-01T00:00:00Z");
const TO = new Date("2026-03-02T00:00:00Z");
const DURING = new Date("2026-03-01T12:00:00Z");

/** A stand-in for Stripe with the given payments. */
function ledger(payments: StripePayment[]): PaymentLedger {
  return {
    succeeded: async () => payments.filter((p) => p.status === "succeeded"),
    get: async (id) => payments.find((p) => p.id === id) ?? null,
  };
}

const pay = (id: string, cents: number, over: Partial<StripePayment> = {}) => ({
  id,
  cents,
  refundedCents: 0,
  status: "succeeded",
  ...over,
});

let donorId: string;
let n = 0;
async function donation(
  over: Partial<Prisma.DonationUncheckedCreateInput> = {},
) {
  n += 1;
  return db().donation.create({
    data: {
      donorId,
      donorName: "Test Giver",
      checkoutId: `chk-${n}-${Date.now()}`,
      amountCents: 10_000,
      isGuest: true,
      language: "en",
      status: "PAID",
      paidAt: DURING,
      stripePaymentIntentId: `pi_${n}`,
      ...over,
    },
  });
}

beforeEach(async () => {
  sent.length = 0;
  await db().donation.deleteMany();
  await db().donor.deleteMany();
  await db().user.deleteMany();
  donorId = (
    await db().donor.create({
      data: { email: "giver@example.com", name: "Test Giver" },
    })
  ).id;
});

afterAll(async () => {
  await db().$disconnect();
});

describe("nightly Stripe check", () => {
  it("finds nothing when Stripe and our records agree", async () => {
    const d = await donation({ feeCoveredCents: 300 });
    const result = await reconcile(
      FROM,
      TO,
      ledger([pay(d.stripePaymentIntentId!, 10_300)]),
    );
    expect(result.mismatches).toEqual([]);
  });

  it("flags a Stripe payment with no donation", async () => {
    const result = await reconcile(FROM, TO, ledger([pay("pi_lost", 5_000)]));
    expect(result.mismatches).toEqual([
      expect.objectContaining({ ref: "pi_lost" }),
    ]);
  });

  it("flags a payment we still have as pending", async () => {
    const d = await donation({ status: "PENDING", paidAt: null });
    const result = await reconcile(
      FROM,
      TO,
      ledger([pay(d.stripePaymentIntentId!, 10_000)]),
    );
    expect(result.mismatches[0]).toMatchObject({ ref: d.id });
    expect(result.mismatches[0].problem).toContain("PENDING");
  });

  it("flags a different amount and a missing refund", async () => {
    const d = await donation();
    const result = await reconcile(
      FROM,
      TO,
      ledger([pay(d.stripePaymentIntentId!, 9_000, { refundedCents: 2_000 })]),
    );
    expect(result.mismatches.map((m) => m.problem)).toEqual([
      expect.stringContaining("$90.00"),
      expect.stringContaining("refunded $20.00"),
    ]);
  });

  it("flags a donation paid here that Stripe never collected", async () => {
    const d = await donation();
    const result = await reconcile(
      FROM,
      TO,
      ledger([pay(d.stripePaymentIntentId!, 10_000, { status: "canceled" })]),
    );
    expect(result.mismatches[0].problem).toContain("canceled");
  });

  it("accepts a bank debit created before the day it was paid", async () => {
    const d = await donation();
    // Not in the day's list, but succeeded when looked up on its own.
    const stripe: PaymentLedger = {
      succeeded: async () => [],
      get: async () => pay(d.stripePaymentIntentId!, 10_000),
    };
    expect((await reconcile(FROM, TO, stripe)).mismatches).toEqual([]);
  });

  it("emails admins only when something differs", async () => {
    await db().user.create({
      data: {
        id: "a1",
        name: "Admin",
        email: "admin@example.com",
        isSuperAdmin: true,
      },
    });
    const { from } = yesterday();
    await nightlyReconcile(ledger([]));
    expect(sent).toHaveLength(0);

    await donation({ paidAt: new Date(from.getTime() + 1000) });
    const line = await nightlyReconcile(ledger([]));
    expect(line).toContain("1 of 1");
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(["admin@example.com"]);
  });
});

describe("funds", () => {
  it("names each gift's fund", () => {
    expect(fundOf({ purpose: "ZAKAT", giftType: null })).toBe("ZAKAT");
    expect(fundOf({ purpose: "SADAQAH", giftType: null })).toBe("SADAQAH");
    expect(fundOf({ purpose: null, giftType: "KAFFARAH_OATH" })).toBe(
      "KAFFARAH",
    );
    expect(fundOf({ purpose: null, giftType: null })).toBe("UNMARKED");
  });

  it("totals paid gifts per fund, net of refunds, and never mixes them", async () => {
    await donation({ purpose: "ZAKAT", amountCents: 10_000 });
    await donation({
      purpose: "ZAKAT",
      amountCents: 5_000,
      refundedCents: 1_000,
    });
    await donation({ purpose: "SADAQAH", amountCents: 2_500 });
    await donation({ purpose: "SADAQAH", status: "FAILED", paidAt: null });
    await donation({ giftType: "FITR", giftQuantity: 2, amountCents: 2_000 });

    const totals = Object.fromEntries(
      (await fundTotals()).map((f) => [f.key, f]),
    );
    expect(totals.ZAKAT).toMatchObject({ cents: 14_000, gifts: 2 });
    expect(totals.SADAQAH).toMatchObject({ cents: 2_500, gifts: 1 });
    expect(totals.FITR).toMatchObject({ cents: 2_000, gifts: 1 });
    // Shown only while older, unmarked gifts exist.
    expect(totals.UNMARKED).toBeUndefined();
  });
});

describe("Excel export", () => {
  it("writes the filtered donations with their fund and net amount", async () => {
    await donation({
      purpose: "ZAKAT",
      amountCents: 10_000,
      stripeFeeCents: 320,
    });
    await donation({ purpose: "SADAQAH", status: "FAILED", paidAt: null });

    const { buffer, count } = await donationsWorkbook(
      parseDonationFilters({ status: "PAID" }),
    );
    expect(count).toBe(1);

    const book = new ExcelJS.Workbook();
    await book.xlsx.load(buffer as ArrayBuffer);
    const sheet = book.getWorksheet("Donations")!;
    expect(sheet.rowCount).toBe(2);
    const header = (sheet.getRow(1).values as string[]).slice(1);
    const row = sheet.getRow(2);
    const cell = (name: string) => row.getCell(header.indexOf(name) + 1).value;
    expect(cell("Fund")).toBe("Zakat");
    expect(cell("Gift")).toBe(100);
    expect(cell("Net to cause")).toBe(96.8);
  });
});
