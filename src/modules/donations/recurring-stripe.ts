import type Stripe from "stripe";
import { stripe } from "./stripe";

/** What the app needs to know about a Stripe subscription. */
export type SubscriptionState = {
  id: string;
  /** Stripe's status, e.g. active, past_due, canceled. */
  status: string;
  /** Collection is paused by the donor. */
  paused: boolean;
  amountCents: number;
  /** When Stripe will next charge, or null once canceled. */
  nextPaymentAt: Date | null;
  /** RecurringGift.id, set when the subscription was made. */
  giftId: string | null;
};

export type SubscriptionPage = {
  giftId: string;
  customerId: string;
  /** Shown on Stripe's page and the donor's bank statement line. */
  name: string;
  amountCents: number;
  language: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
};

/** The Stripe calls monthly giving makes, so tests can stand in. */
export interface RecurringGateway {
  createCustomer(input: {
    donorId: string;
    email: string;
    name: string;
  }): Promise<string>;
  createSubscriptionPage(
    input: SubscriptionPage,
  ): Promise<{ id: string; url: string }>;
  /** The page's address, or null once it has been finished or has expired. */
  pageUrl(sessionId: string): Promise<string | null>;
  subscription(id: string): Promise<SubscriptionState>;
  /** Charges the new amount from the next payment on, without proration. */
  changeAmount(id: string, amountCents: number): Promise<SubscriptionState>;
  setPaused(id: string, paused: boolean): Promise<SubscriptionState>;
  cancel(id: string): Promise<SubscriptionState>;
  /** A Stripe page where the donor replaces the card for monthly gifts. */
  cardUpdateUrl(input: {
    customerId: string;
    returnUrl: string;
    language: string;
  }): Promise<string>;
  /** The PaymentIntent that paid an invoice, or null if none did. */
  invoicePaymentIntent(invoiceId: string): Promise<string | null>;
}

const idOf = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : (value?.id ?? null);

export function toState(sub: Stripe.Subscription): SubscriptionState {
  const item = sub.items.data[0];
  const ended =
    sub.status === "canceled" || sub.status === "incomplete_expired";
  return {
    id: sub.id,
    status: sub.status,
    paused: Boolean(sub.pause_collection) || sub.status === "paused",
    amountCents: item?.price.unit_amount ?? 0,
    nextPaymentAt:
      ended || !item ? null : new Date(item.current_period_end * 1000),
    giftId: sub.metadata.recurringGiftId || null,
  };
}

// Stripe has no Urdu or Arabic; "auto" follows the browser.
const stripeLocale = (language: string) =>
  language === "en" ? ("en" as const) : ("auto" as const);

export const stripeRecurringGateway: RecurringGateway = {
  async createCustomer({ donorId, email, name }) {
    const customer = await stripe().customers.create(
      { email, name, metadata: { donorId } },
      // A retry can never make a second customer for one donor.
      { idempotencyKey: `customer:${donorId}` },
    );
    return customer.id;
  },
  async createSubscriptionPage(input) {
    const metadata = { recurringGiftId: input.giftId };
    const session = await stripe().checkout.sessions.create(
      {
        mode: "subscription",
        customer: input.customerId,
        // Gifts are recorded in US dollars, so never offer a local currency.
        adaptive_pricing: { enabled: false },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "usd",
              unit_amount: input.amountCents,
              recurring: { interval: "month" },
              product_data: { name: input.name },
            },
          },
        ],
        client_reference_id: input.giftId,
        metadata,
        // The webhook finds the gift through the subscription's metadata.
        subscription_data: { metadata },
        locale: stripeLocale(input.language),
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        expires_at: Math.floor(input.expiresAt.getTime() / 1000),
      },
      { idempotencyKey: `subscribe:${input.giftId}` },
    );
    if (!session.url) throw new Error("Checkout Session has no URL");
    return { id: session.id, url: session.url };
  },
  async pageUrl(id) {
    const session = await stripe().checkout.sessions.retrieve(id);
    return session.status === "open" ? session.url : null;
  },
  async subscription(id) {
    return toState(await stripe().subscriptions.retrieve(id));
  },
  async changeAmount(id, amountCents) {
    const sub = await stripe().subscriptions.retrieve(id);
    const item = sub.items.data[0];
    const product = idOf(item.price.product);
    if (!product) throw new Error(`Subscription ${id} has no product`);
    return toState(
      await stripe().subscriptions.update(id, {
        items: [
          {
            id: item.id,
            price_data: {
              currency: "usd",
              product,
              unit_amount: amountCents,
              recurring: { interval: "month" },
            },
          },
        ],
        proration_behavior: "none",
      }),
    );
  },
  async setPaused(id, paused) {
    return toState(
      await stripe().subscriptions.update(id, {
        // Months while paused are skipped, not charged later.
        pause_collection: paused ? { behavior: "void" } : "",
      }),
    );
  },
  async cancel(id) {
    return toState(await stripe().subscriptions.cancel(id));
  },
  async cardUpdateUrl({ customerId, returnUrl, language }) {
    const session = await stripe().billingPortal.sessions.create({
      customer: customerId,
      return_url: returnUrl,
      locale: stripeLocale(language),
      flow_data: {
        type: "payment_method_update",
        after_completion: {
          type: "redirect",
          redirect: { return_url: returnUrl },
        },
      },
    });
    // Stripe makes the new card the default for the customer and for their
    // active subscriptions, so the next monthly payment uses it.
    return session.url;
  },
  async invoicePaymentIntent(invoiceId) {
    const payments = await stripe().invoicePayments.list({
      invoice: invoiceId,
      status: "paid",
      limit: 10,
    });
    for (const payment of payments.data) {
      const intent = idOf(payment.payment.payment_intent);
      if (intent) return intent;
    }
    return null;
  },
};
