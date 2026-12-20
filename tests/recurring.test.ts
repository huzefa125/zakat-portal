import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { queue, QUEUES } from "@/lib/queue";
import {
  changeRecurring,
  handleStripeEvent,
  monthlyGiftsOf,
  queueReminders,
  sendRecurringNotice,
  startRecurring,
} from "@/modules/donations";
import type { RecurringInput } from "@/modules/donations/recurring";
import type {
  RecurringGateway,
  SubscriptionState,
} from "@/modules/donations/recurring-stripe";

const DAY = 86_400_000;

/** Stands in for Stripe: one subscription per gift, kept in memory. */
function fakeStripe() {
  const subs = new Map<string, SubscriptionState>();
  const calls: string[] = [];
  const gateway: RecurringGateway = {
    createCustomer: async ({ donorId }) => {
      calls.push("customer");
      return `cus_${donorId}`;
    },
    createSubscriptionPage: async ({ giftId, amountCents }) => {
      calls.push("page");
      subs.set(`sub_${giftId}`, {
        id: `sub_${giftId}`,
        status: "incomplete",
        paused: false,
        amountCents,
        nextPaymentAt: null,
        giftId,
      });
      return { id: `cs_${giftId}`, url: `https://pay.test/${giftId}` };
    },
    pageUrl: async (id) => `https://pay.test/${id.slice(3)}`,
    subscription: async (id) => {
      const sub = subs.get(id);
      if (!sub) throw new Error(`no ${id}`);
      return sub;
    },
    changeAmount: async (id, amountCents) => set(id, { amountCents }),
    setPaused: async (id, paused) => set(id, { paused }),
    cancel: async (id) => set(id, { status: "canceled", nextPaymentAt: null }),
    cardUpdateUrl: async () => "https://billing.test/card",
    invoicePaymentIntent: async (invoiceId) => `pi_${invoiceId}`,
  };
  function set(id: string, change: Partial<SubscriptionState>) {
    const next = { ...subs.get(id)!, ...change };
    subs.set(id, next);
    return next;
  }
  return { gateway, subs, set, calls };
}

let stripe = fakeStripe();

const donor = {
  userId: "user_monthly",
  email: "Monthly@Example.com",
  name: "Monthly Giver",
};

const input = (over: Partial<RecurringInput> = {}): RecurringInput => ({
  checkoutId: randomUUID(),
  amountCents: 5_000,
  language: "en",
  category: "FUQARA",
  ...over,
});

const event = (type: string, object: object) =>
  ({
    id: `evt_${randomUUID()}`,
    type,
    created: Math.floor(Date.now() / 1000),
    data: { object },
  }) as unknown as Stripe.Event;

const invoice = (subscription: string, over: object = {}) => ({
  id: `in_${randomUUID()}`,
  amount_paid: 5_000,
  currency: "usd",
  billing_reason: "subscription_cycle",
  attempt_count: 1,
  status_transitions: { paid_at: Math.floor(Date.now() / 1000) },
  parent: { subscription_details: { subscription } },
  ...over,
});

/** Signs up, finishes Stripe's page and pays the first month. */
async function activeGift(over: Partial<RecurringInput> = {}) {
  const { giftId } = await startRecurring(input(over), donor, stripe.gateway);
  const subId = `sub_${giftId}`;
  stripe.set(subId, {
    status: "active",
    nextPaymentAt: new Date(Date.now() + 30 * DAY),
  });
  await handleStripeEvent(
    event(
      "invoice.paid",
      invoice(subId, { billing_reason: "subscription_create" }),
    ),
    stripe.gateway,
  );
  return { giftId, subId };
}

async function notices(giftId: string) {
  const rows = await db().$queryRaw<{ kind: string }[]>`
    SELECT data->>'kind' AS kind FROM pgboss.job
    WHERE name = ${QUEUES.sendRecurringNotice}
      AND data->>'giftId' = ${giftId}
    ORDER BY created_on`;
  return rows.map((row) => row.kind);
}

beforeEach(async () => {
  stripe = fakeStripe();
  await db().donation.deleteMany();
  await db().recurringGift.deleteMany();
  await db().donor.deleteMany();
  await db().user.deleteMany();
  await db().processedStripeEvent.deleteMany();
  await db().user.create({
    data: {
      id: donor.userId,
      name: donor.name,
      email: donor.email.toLowerCase(),
      emailVerified: true,
    },
  });
});

afterAll(async () => {
  await db().donation.deleteMany();
  await db().recurringGift.deleteMany();
  await (await queue()).stop();
  await db().$disconnect();
});

describe("starting a monthly gift", () => {
  it("makes one customer and one page, even when retried", async () => {
    const same = input();
    const first = await startRecurring(same, donor, stripe.gateway);
    const again = await startRecurring(same, donor, stripe.gateway);
    expect(again.giftId).toBe(first.giftId);
    expect(stripe.calls).toEqual(["customer", "page"]);
    const saved = await db().donor.findUniqueOrThrow({
      where: { email: "monthly@example.com" },
    });
    expect(saved.stripeCustomerId).toBe(`cus_${saved.id}`);
  });

  it("refuses an amount outside the gift limits", async () => {
    await expect(
      startRecurring(input({ amountCents: 1 }), donor, stripe.gateway),
    ).rejects.toMatchObject({ code: "AMOUNT_OUT_OF_RANGE" });
  });

  it("refuses the same checkout with different details", async () => {
    const same = input();
    await startRecurring(same, donor, stripe.gateway);
    await expect(
      startRecurring({ ...same, amountCents: 9_000 }, donor, stripe.gateway),
    ).rejects.toMatchObject({ code: "CHECKOUT_CONFLICT" });
  });

  it("stays hidden from My Donations until Stripe's page is finished", async () => {
    await startRecurring(input(), donor, stripe.gateway);
    expect(await monthlyGiftsOf(donor.userId)).toEqual([]);
  });
});

describe("monthly payments", () => {
  it("activates on the first payment and records it as a donation", async () => {
    const { giftId } = await activeGift();
    const gift = await db().recurringGift.findUniqueOrThrow({
      where: { id: giftId },
    });
    expect(gift.status).toBe("ACTIVE");
    expect(gift.nextPaymentAt).not.toBeNull();
    const [donation] = await db().donation.findMany({
      where: { recurringGiftId: giftId },
    });
    expect(donation).toMatchObject({
      status: "PAID",
      amountCents: 5_000,
      feeCoveredCents: 0,
      isGuest: false,
      category: "FUQARA",
    });
    expect(donation.stripeFeeCents).toBeGreaterThan(0);
    expect(await notices(giftId)).toEqual(["started"]);
  });

  it("records each invoice once, even when Stripe sends it twice", async () => {
    const { giftId, subId } = await activeGift();
    const month = invoice(subId);
    await handleStripeEvent(event("invoice.paid", month), stripe.gateway);
    await handleStripeEvent(event("invoice.paid", month), stripe.gateway);
    expect(
      await db().donation.count({ where: { recurringGiftId: giftId } }),
    ).toBe(2);
  });

  it("shows payments in the donor's history, tagged monthly", async () => {
    await activeGift();
    const { giftsOf } = await import("@/modules/donations");
    const [gift] = await giftsOf(donor.userId);
    expect(gift.monthly).toBe(true);
  });

  it("emails once when a monthly payment fails, not on each retry", async () => {
    const { giftId, subId } = await activeGift();
    stripe.set(subId, { status: "past_due" });
    const failed = invoice(subId, { amount_paid: 0 });
    await handleStripeEvent(
      event("invoice.payment_failed", failed),
      stripe.gateway,
    );
    await handleStripeEvent(
      event("invoice.payment_failed", { ...failed, attempt_count: 2 }),
      stripe.gateway,
    );
    const gift = await db().recurringGift.findUniqueOrThrow({
      where: { id: giftId },
    });
    expect(gift.status).toBe("PAST_DUE");
    expect(await notices(giftId)).toEqual(["started", "failed"]);
  });

  it("keeps a canceled gift canceled when an old event arrives late", async () => {
    const { giftId, subId } = await activeGift();
    await changeRecurring(
      donor.userId,
      giftId,
      { action: "cancel" },
      stripe.gateway,
    );
    // Stripe now answers canceled, but even a stale answer must not revive it.
    stripe.set(subId, { status: "active" });
    await handleStripeEvent(
      event("customer.subscription.updated", { id: subId }),
      stripe.gateway,
    );
    const gift = await db().recurringGift.findUniqueOrThrow({
      where: { id: giftId },
    });
    expect(gift.status).toBe("CANCELED");
  });
});

describe("donor changes", () => {
  it("changes the amount, pauses, resumes and stops, emailing each once", async () => {
    const { giftId, subId } = await activeGift();
    const change = (action: Parameters<typeof changeRecurring>[2]) =>
      changeRecurring(donor.userId, giftId, action, stripe.gateway);

    await change({ action: "amount", amountCents: 7_500 });
    // The webhook for the same change must not send a second email.
    await handleStripeEvent(
      event("customer.subscription.updated", { id: subId }),
      stripe.gateway,
    );
    await change({ action: "pause" });
    await change({ action: "resume" });
    await change({ action: "cancel" });

    const gift = await db().recurringGift.findUniqueOrThrow({
      where: { id: giftId },
    });
    expect(gift).toMatchObject({ status: "CANCELED", amountCents: 7_500 });
    expect(gift.canceledAt).not.toBeNull();
    expect(await notices(giftId)).toEqual([
      "started",
      "amount",
      "paused",
      "resumed",
      "canceled",
    ]);
  });

  it("only lets the donor change their own gifts", async () => {
    const { giftId } = await activeGift();
    await expect(
      changeRecurring(
        "someone_else",
        giftId,
        { action: "cancel" },
        stripe.gateway,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("refuses a new amount outside the limits", async () => {
    const { giftId } = await activeGift();
    await expect(
      changeRecurring(
        donor.userId,
        giftId,
        { action: "amount", amountCents: 1 },
        stripe.gateway,
      ),
    ).rejects.toMatchObject({ code: "AMOUNT_OUT_OF_RANGE" });
  });

  it("cannot change a gift once it has stopped", async () => {
    const { giftId } = await activeGift();
    const cancel = { action: "cancel" } as const;
    await changeRecurring(donor.userId, giftId, cancel, stripe.gateway);
    await expect(
      changeRecurring(
        donor.userId,
        giftId,
        { action: "pause" },
        stripe.gateway,
      ),
    ).rejects.toMatchObject({ code: "NOT_ALLOWED" });
  });
});

describe("reminders", () => {
  it("reminds once, a few days before the payment", async () => {
    const { giftId } = await activeGift();
    const now = Date.now();
    await db().recurringGift.update({
      where: { id: giftId },
      data: { nextPaymentAt: new Date(now + 2 * DAY) },
    });
    expect(await queueReminders(new Date(now))).toBe(1);
    expect(await queueReminders(new Date(now))).toBe(0);
    expect(await notices(giftId)).toEqual(["started", "upcoming"]);
  });

  it("skips paused gifts and payments far away", async () => {
    const { giftId } = await activeGift();
    expect(await queueReminders()).toBe(0);
    await db().recurringGift.update({
      where: { id: giftId },
      data: { status: "PAUSED", nextPaymentAt: new Date(Date.now() + DAY) },
    });
    expect(await queueReminders()).toBe(0);
  });
});

describe("notice emails", () => {
  it("writes in the donor's language and skips stale reminders", async () => {
    const { giftId } = await activeGift({ language: "ur" });
    const sent: { subject?: string; text?: string }[] = [];
    const deliver = async (message: { subject?: string; text?: string }) => {
      sent.push(message);
    };
    expect(
      await sendRecurringNotice({ giftId, kind: "started" }, deliver as never),
    ).toBe("sent");
    expect(sent[0].subject).toBe("آپ کا ماہانہ عطیہ شروع ہو گیا ہے");
    expect(sent[0].text).toContain("/my-donations");

    await db().recurringGift.update({
      where: { id: giftId },
      data: { status: "PAUSED" },
    });
    expect(
      await sendRecurringNotice({ giftId, kind: "upcoming" }, deliver as never),
    ).toBe("skipped");
  });
});
