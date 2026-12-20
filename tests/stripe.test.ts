import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { startCheckout } from "@/modules/donations";
import {
  apiOverride,
  stripeFeeLookup,
  stripeGateway,
} from "@/modules/donations/stripe";
import { stripeRecurringGateway } from "@/modules/donations/recurring-stripe";

// Runs the real Stripe library against stripe-mock (`npm run db:up`). The mock
// checks each request against Stripe's API description but moves no money.
afterAll(() => db().$disconnect());

describe("Stripe gateway", () => {
  it("sends requests Stripe's API accepts", async () => {
    const donationId = randomUUID();
    const page = await stripeGateway.createPage({
      donationId,
      lines: [
        { name: "General Zakat", amountCents: 5000 },
        { name: "Fees covered", amountCents: 181 },
      ],
      email: "mock@example.com",
      language: "ur",
      successUrl: "http://localhost:3000/donate/thank-you",
      cancelUrl: "http://localhost:3000/donate?amount=50",
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    expect(page.id).toMatch(/^cs_/);
    expect(page.url).toMatch(/^https:/);
    await expect(stripeGateway.pageUrl(page.id)).resolves.not.toBeUndefined();
    await expect(stripeGateway.expirePage(page.id)).resolves.toBeUndefined();
  });

  it("records the payment page on a new donation", async () => {
    await db().donation.deleteMany();
    await db().donor.deleteMany();
    await db().setting.upsert({
      where: { key: "guestThresholdCents" },
      create: { key: "guestThresholdCents", value: 50_000 },
      update: { value: 50_000 },
    });
    const result = await startCheckout(
      {
        checkoutId: randomUUID(),
        amountCents: 2400,
        giftType: "FITR",
        giftQuantity: 2,
        language: "en",
        name: "Mock Giver",
        email: "mock@example.com",
      },
      null,
      stripeGateway,
    );
    const saved = await db().donation.findUniqueOrThrow({
      where: { id: result.donationId },
    });
    expect(saved.stripeCheckoutSessionId).toMatch(/^cs_/);
    expect(result.url).toMatch(/^https:/);
    expect(saved.status).toBe("PENDING");
  });

  it("reads the fee from the charge's balance transaction", async () => {
    // stripe-mock answers with fixture data, so only the call's shape is
    // checked here: Stripe accepts the expand, and a number or null comes back.
    const fee = await stripeFeeLookup("pi_123");
    expect(fee === null || Number.isInteger(fee)).toBe(true);
  });

  it("refuses to point a live key anywhere but Stripe", () => {
    expect(() => apiOverride("sk_live_x", "127.0.0.1:12111")).toThrow();
    expect(apiOverride("sk_live_x", "")).toEqual({});
    expect(apiOverride("sk_test_123", "stripemock:12111")).toEqual({
      host: "stripemock",
      port: "12111",
      protocol: "http",
    });
  });

  it("sends monthly gift requests Stripe's API accepts", async () => {
    const recurring = stripeRecurringGateway;
    const customer = await recurring.createCustomer({
      donorId: randomUUID(),
      email: "mock@example.com",
      name: "Mock Giver",
    });
    expect(customer).toMatch(/^cus_/);
    const page = await recurring.createSubscriptionPage({
      giftId: randomUUID(),
      customerId: customer,
      name: "Monthly gift: The poor",
      amountCents: 5000,
      language: "ar",
      successUrl: "http://localhost:3000/donate/thank-you?monthly=1",
      cancelUrl: "http://localhost:3000/donate?amount=50&monthly=1",
      expiresAt: new Date(Date.now() + 3600 * 1000),
    });
    expect(page.id).toMatch(/^cs_/);

    // stripe-mock answers with fixtures, so these check the calls' shape.
    const state = await recurring.subscription("sub_123");
    expect(state.id).toMatch(/^sub_/);
    await expect(recurring.changeAmount("sub_123", 7500)).resolves.toBeTruthy();
    await expect(recurring.setPaused("sub_123", true)).resolves.toBeTruthy();
    await expect(recurring.setPaused("sub_123", false)).resolves.toBeTruthy();
    await expect(recurring.cancel("sub_123")).resolves.toBeTruthy();
    await expect(
      recurring.cardUpdateUrl({
        customerId: customer,
        returnUrl: "http://localhost:3000/my-donations",
        language: "ur",
      }),
    ).resolves.toMatch(/^https:/);
    const intent = await recurring.invoicePaymentIntent("in_123");
    expect(intent === null || intent.startsWith("pi_")).toBe(true);
  });
});
