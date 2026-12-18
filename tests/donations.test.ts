import { randomUUID } from "node:crypto";
import Stripe from "stripe";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { queue, QUEUES } from "@/lib/queue";
import {
  expirePendingDonations,
  handleStripeEvent,
  pruneProcessedEvents,
  checkoutSchema,
  FeeNotSettled,
  recordStripeFee,
  sendReceipt,
  startCheckout,
  unrecordedFeeIds,
  unsentReceiptIds,
} from "@/modules/donations";
import type { CheckoutInput } from "@/modules/donations/checkout";
import type { PaymentGateway } from "@/modules/donations/stripe";
import { linkVerifiedDonor } from "@/modules/donors";

const gateway: PaymentGateway = {
  createPage: async ({ donationId }) => ({
    id: `cs_${donationId}`,
    url: `https://pay.test/${donationId}`,
  }),
  pageUrl: async (id) => `https://pay.test/${id.slice(3)}`,
  expirePage: async () => {},
  cancel: async () => {},
};

const input = (over: Partial<CheckoutInput> = {}): CheckoutInput => ({
  checkoutId: randomUUID(),
  amountCents: 20_000,
  language: "en",
  name: "Guest Giver",
  email: "guest@example.com",
  ...over,
});

const event = (type: string, object: object, id = `evt_${randomUUID()}`) =>
  ({
    id,
    type,
    created: Math.floor(Date.now() / 1000),
    data: { object },
  }) as unknown as Stripe.Event;

const succeeded = (donationId: string, cents: number, id?: string) =>
  event(
    "payment_intent.succeeded",
    {
      id: `pi_${donationId}`,
      amount_received: cents,
      metadata: { donationId },
    },
    id,
  );

async function queuedReceipts(donationId: string) {
  const rows = await db().$queryRaw<{ n: bigint }[]>`
    SELECT count(*) AS n FROM pgboss.job
    WHERE name = ${QUEUES.sendReceipt} AND data->>'donationId' = ${donationId}`;
  return Number(rows[0].n);
}

beforeEach(async () => {
  await db().donation.deleteMany();
  await db().donor.deleteMany();
  await db().user.deleteMany();
  await db().processedStripeEvent.deleteMany();
  await db().setting.upsert({
    where: { key: "guestThresholdCents" },
    create: { key: "guestThresholdCents", value: 50_000 },
    update: { value: 50_000 },
  });
});

afterAll(async () => {
  await (await queue()).stop();
  await db().$disconnect();
});

describe("guest threshold", () => {
  it("allows exactly the threshold and rejects one cent more", async () => {
    await startCheckout(input({ amountCents: 50_000 }), null, gateway);
    await expect(
      startCheckout(input({ amountCents: 100 }), null, gateway),
    ).rejects.toMatchObject({ code: "LOGIN_REQUIRED" });
  });

  it("treats differently written emails as one donor", async () => {
    await startCheckout(input({ amountCents: 40_000 }), null, gateway);
    await expect(
      startCheckout(input({ email: "  GUEST@Example.com " }), null, gateway),
    ).rejects.toMatchObject({ code: "LOGIN_REQUIRED" });
  });

  it("holds under parallel requests", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 6 }, () => startCheckout(input(), null, gateway)),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
  });

  it("requires login for every gift when no threshold is set", async () => {
    await db().setting.deleteMany();
    await expect(startCheckout(input(), null, gateway)).rejects.toMatchObject({
      code: "LOGIN_REQUIRED",
    });
  });

  it("does not apply to a signed-in donor", async () => {
    const user = await db().user.create({
      data: { id: "u1", name: "Member", email: "member@example.com" },
    });
    const result = await startCheckout(
      input({ amountCents: 900_000 }),
      { userId: user.id, email: user.email, name: user.name },
      gateway,
    );
    expect(result.totalCents).toBe(900_000);
  });

  it("reuses one donation when a checkout is retried", async () => {
    const same = input();
    const first = await startCheckout(same, null, gateway);
    const second = await startCheckout(same, null, gateway);
    expect(second.donationId).toBe(first.donationId);
    expect(await db().donation.count()).toBe(1);
  });

  it("stops counting abandoned checkouts once expired", async () => {
    await startCheckout(input({ amountCents: 50_000 }), null, gateway);
    await db().donation.updateMany({
      data: { createdAt: new Date(Date.now() - 2 * 3600 * 1000) },
    });
    expect(await expirePendingDonations(gateway)).toBe(1);
    await expect(startCheckout(input(), null, gateway)).resolves.toBeTruthy();
  });
});

describe("fees and fixed gifts", () => {
  const setting = (key: string, value: number) =>
    db().setting.upsert({
      where: { key },
      create: { key, value },
      update: { value },
    });

  it("takes card and platform fees out of an ordinary gift", async () => {
    await setting("platformFeeBps", 500);
    const result = await startCheckout(
      input({ amountCents: 10_000 }),
      null,
      gateway,
    );
    expect(result.totalCents).toBe(10_000);
    const saved = await db().donation.findUniqueOrThrow({
      where: { id: result.donationId },
    });
    expect(saved).toMatchObject({
      amountCents: 10_000,
      feeCoveredCents: 0,
      stripeFeeCents: 320,
      platformFeeCents: 500,
      giftType: null,
    });
  });

  it("adds the fees on top of Zakat al-Fitr", async () => {
    await setting("platformFeeBps", 500);
    await setting("fitrCents", 1200);
    const result = await startCheckout(
      input({ amountCents: 4800, giftType: "FITR", giftQuantity: 4 }),
      null,
      gateway,
    );
    const saved = await db().donation.findUniqueOrThrow({
      where: { id: result.donationId },
    });
    expect(saved).toMatchObject({
      giftType: "FITR",
      giftQuantity: 4,
      amountCents: 4800,
      category: null,
    });
    const net =
      saved.amountCents +
      saved.feeCoveredCents -
      saved.stripeFeeCents -
      saved.platformFeeCents;
    expect(net).toBeGreaterThanOrEqual(4800);
    expect(result.totalCents).toBe(saved.amountCents + saved.feeCoveredCents);
  });

  it("refuses a fixed gift at an old price", async () => {
    await setting("fidyaCents", 1500);
    await expect(
      startCheckout(
        input({ amountCents: 2400, giftType: "FIDYA", giftQuantity: 2 }),
        null,
        gateway,
      ),
    ).rejects.toMatchObject({ code: "PRICE_CHANGED" });
  });

  it("prices Kaffarah at 60 meals a fast and 10 an oath", async () => {
    await setting("kaffarahMealCents", 1000);
    await setting("guestThresholdCents", 1_000_000);
    for (const [giftType, cents] of [
      ["KAFFARAH_FAST", 60_000],
      ["KAFFARAH_OATH", 10_000],
    ] as const) {
      await expect(
        startCheckout(
          input({ amountCents: cents, giftType, giftQuantity: 1 }),
          null,
          gateway,
        ),
      ).resolves.toMatchObject({ donationId: expect.any(String) });
    }
  });

  it("keeps fixed gifts out of campaigns and categories", () => {
    const base = {
      checkoutId: randomUUID(),
      amountCents: 1200,
      language: "en",
      giftType: "FITR",
      giftQuantity: 1,
    };
    expect(checkoutSchema.safeParse(base).success).toBe(true);
    expect(
      checkoutSchema.safeParse({ ...base, campaignSlug: "water" }).success,
    ).toBe(false);
    expect(
      checkoutSchema.safeParse({ ...base, category: "FUQARA" }).success,
    ).toBe(false);
    expect(
      checkoutSchema.safeParse({ ...base, giftQuantity: undefined }).success,
    ).toBe(false);
    expect(
      checkoutSchema.safeParse({ ...base, giftType: undefined }).success,
    ).toBe(false);
  });
});

describe("actual Stripe fee", () => {
  async function paidDonation() {
    const { donationId } = await startCheckout(
      input({ amountCents: 10_000 }),
      null,
      gateway,
    );
    await handleStripeEvent(succeeded(donationId, 10_000));
    return donationId;
  }

  it("queues the fee lookup when a payment succeeds", async () => {
    const donationId = await paidDonation();
    const rows = await db().$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM pgboss.job
      WHERE name = ${QUEUES.recordStripeFee}
        AND data->>'donationId' = ${donationId}`;
    expect(Number(rows[0].n)).toBe(1);
  });

  it("replaces the estimate with Stripe's fee, once", async () => {
    const donationId = await paidDonation();
    const before = await db().donation.findUniqueOrThrow({
      where: { id: donationId },
    });
    expect(before.stripeFeeCents).toBe(320);
    expect(before.stripeFeeRecordedAt).toBeNull();

    const lookup = vi.fn(async () => 359);
    expect(await recordStripeFee(donationId, lookup)).toBe("recorded");
    expect(await recordStripeFee(donationId, lookup)).toBe("skipped");
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith(`pi_${donationId}`);

    const after = await db().donation.findUniqueOrThrow({
      where: { id: donationId },
    });
    expect(after.stripeFeeCents).toBe(359);
    expect(after.stripeFeeRecordedAt).not.toBeNull();
  });

  it("retries while Stripe has not settled the fee", async () => {
    const donationId = await paidDonation();
    await expect(
      recordStripeFee(donationId, async () => null),
    ).rejects.toBeInstanceOf(FeeNotSettled);
    const after = await db().donation.findUniqueOrThrow({
      where: { id: donationId },
    });
    expect(after.stripeFeeRecordedAt).toBeNull();
  });

  it("sweeps paid gifts still on the estimate after an hour", async () => {
    const donationId = await paidDonation();
    await db().$executeRaw`DELETE FROM pgboss.job
      WHERE name = ${QUEUES.recordStripeFee}`;
    expect(await unrecordedFeeIds()).toEqual([]);
    await db().donation.update({
      where: { id: donationId },
      data: { paidAt: new Date(Date.now() - 2 * 3600 * 1000) },
    });
    expect(await unrecordedFeeIds()).toEqual([donationId]);
  });
});

describe("guest history", () => {
  it("attaches past gifts to the verified account", async () => {
    await startCheckout(input(), null, gateway);
    const user = await db().user.create({
      data: { id: "u2", name: "Guest", email: "guest@example.com" },
    });
    const donor = await linkVerifiedDonor(user);
    expect(donor.userId).toBe(user.id);
    expect(await db().donation.count({ where: { donorId: donor.id } })).toBe(1);
  });
});

describe("Stripe webhook", () => {
  it("marks the donation paid and queues one receipt, even when replayed", async () => {
    const { donationId } = await startCheckout(input(), null, gateway);
    const paid = succeeded(donationId, 20_000, "evt_replay");
    expect(await handleStripeEvent(paid)).toBe("processed");
    expect(await handleStripeEvent(paid)).toBe("duplicate");
    const donation = await db().donation.findUniqueOrThrow({
      where: { id: donationId },
    });
    expect(donation.status).toBe("PAID");
    expect(await queuedReceipts(donationId)).toBe(1);
  });

  it("records nothing when processing fails, so Stripe can retry", async () => {
    const { donationId } = await startCheckout(input(), null, gateway);
    await expect(
      handleStripeEvent(succeeded(donationId, 1, "evt_bad")),
    ).rejects.toThrow("Amount mismatch");
    expect(await db().processedStripeEvent.count()).toBe(0);
  });

  const intentEvent = (type: string, donationId: string) =>
    event(type, { id: `pi_${donationId}`, metadata: { donationId } });

  it("holds a bank debit as processing until it settles", async () => {
    const { donationId } = await startCheckout(input(), null, gateway);
    await handleStripeEvent(
      intentEvent("payment_intent.processing", donationId),
    );
    const status = async () =>
      (await db().donation.findUniqueOrThrow({ where: { id: donationId } }))
        .status;
    expect(await status()).toBe("PROCESSING");
    expect(await queuedReceipts(donationId)).toBe(0);

    // The expiry job must not cancel a payment that is on its way.
    await db().donation.updateMany({
      data: { createdAt: new Date(Date.now() - 2 * 3600 * 1000) },
    });
    expect(await expirePendingDonations(gateway)).toBe(0);
    // It still counts towards the guest threshold.
    await expect(
      startCheckout(input({ amountCents: 40_000 }), null, gateway),
    ).rejects.toMatchObject({ code: "LOGIN_REQUIRED" });

    await handleStripeEvent(succeeded(donationId, 20_000));
    expect(await status()).toBe("PAID");
    expect(await queuedReceipts(donationId)).toBe(1);
  });

  it("fails a returned bank debit but not a declined card", async () => {
    const card = await startCheckout(input(), null, gateway);
    await db().donation.update({
      where: { id: card.donationId },
      data: { stripePaymentIntentId: `pi_${card.donationId}` },
    });
    await handleStripeEvent(
      intentEvent("payment_intent.payment_failed", card.donationId),
    );

    const bank = await startCheckout(
      input({ email: "bank@example.com" }),
      null,
      gateway,
    );
    await handleStripeEvent(
      intentEvent("payment_intent.processing", bank.donationId),
    );
    await handleStripeEvent(
      intentEvent("payment_intent.payment_failed", bank.donationId),
    );

    const statuses = await db().donation.findMany({
      select: { id: true, status: true },
    });
    const of = (id: string) => statuses.find((d) => d.id === id)?.status;
    expect(of(card.donationId)).toBe("PENDING");
    expect(of(bank.donationId)).toBe("FAILED");
    expect(await queuedReceipts(bank.donationId)).toBe(0);
  });

  it("keeps a refund that arrives before the success event", async () => {
    const { donationId } = await startCheckout(input(), null, gateway);
    await handleStripeEvent(
      event("charge.refunded", {
        payment_intent: `pi_${donationId}`,
        amount_refunded: 20_000,
        refunded: true,
        // Stripe copies the PaymentIntent metadata onto its charge.
        metadata: { donationId },
      }),
    );
    await handleStripeEvent(succeeded(donationId, 20_000));
    const donation = await db().donation.findUniqueOrThrow({
      where: { id: donationId },
    });
    expect(donation.status).toBe("REFUNDED");
    expect(await queuedReceipts(donationId)).toBe(0);
  });
});

describe("receipts", () => {
  const paidDonation = async () => {
    const { donationId } = await startCheckout(input(), null, gateway);
    await handleStripeEvent(succeeded(donationId, 20_000));
    return donationId;
  };
  const render = async () => Buffer.from("pdf");

  it("sends once, even when the job runs twice at the same time", async () => {
    const id = await paidDonation();
    const deliver = vi.fn(async () => {});
    await Promise.all([
      sendReceipt(id, deliver, render),
      sendReceipt(id, deliver, render),
    ]);
    await sendReceipt(id, deliver, render);
    expect(deliver).toHaveBeenCalledTimes(1);
  });

  it("can be retried after the mail server fails", async () => {
    const id = await paidDonation();
    const broken = vi.fn(async () => {
      throw new Error("smtp down");
    });
    await expect(sendReceipt(id, broken, render)).rejects.toThrow("smtp down");
    expect(await sendReceipt(id, async () => {}, render)).toBe("sent");
  });

  it("sweep skips a receipt that is already queued, then picks it up once the job is gone", async () => {
    const id = await paidDonation();
    await db().donation.update({
      where: { id },
      data: { paidAt: new Date(Date.now() - 20 * 60 * 1000) },
    });
    expect(await unsentReceiptIds()).not.toContain(id);

    await db().$executeRaw`
      UPDATE pgboss.job SET state = 'failed'
      WHERE name = ${QUEUES.sendReceipt} AND data->>'donationId' = ${id}`;
    expect(await unsentReceiptIds()).toContain(id);
  });
});

describe("processed Stripe events", () => {
  it("prunes only IDs older than 30 days", async () => {
    await db().processedStripeEvent.createMany({
      data: [
        {
          id: "evt_old",
          type: "test",
          processedAt: new Date(Date.now() - 31 * 86_400_000),
        },
        { id: "evt_new", type: "test" },
      ],
    });
    expect(await pruneProcessedEvents()).toBe(1);
    const left = await db().processedStripeEvent.findMany();
    expect(left.map((row) => row.id)).toEqual(["evt_new"]);
  });
});
