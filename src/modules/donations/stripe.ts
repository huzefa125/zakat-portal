import Stripe from "stripe";

const globalForStripe = globalThis as unknown as { stripe?: Stripe };

export function stripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  return (globalForStripe.stripe ??= new Stripe(key, apiOverride(key)));
}

/** STRIPE_API_BASE ("host:port") sends calls to stripe-mock instead of Stripe. */
export function apiOverride(key: string, base = process.env.STRIPE_API_BASE) {
  if (!base) return {};
  if (!key.startsWith("sk_test_")) {
    throw new Error("STRIPE_API_BASE only works with a test key");
  }
  const url = new URL(base.includes("://") ? base : `http://${base}`);
  return {
    host: url.hostname,
    port: url.port || 80,
    protocol: url.protocol === "https:" ? "https" : "http",
  } as const;
}

export type CheckoutPage = {
  donationId: string;
  /** What appears on Stripe's page, one line each. */
  lines: { name: string; amountCents: number }[];
  email: string;
  language: string;
  successUrl: string;
  cancelUrl: string;
  expiresAt: Date;
};

/** The few Stripe calls the donation flow makes, so tests can stand in. */
export interface PaymentGateway {
  createPage(input: CheckoutPage): Promise<{ id: string; url: string }>;
  /** The page's address, or null once it has been paid or has expired. */
  pageUrl(sessionId: string): Promise<string | null>;
  /** Closes an unpaid page. Throws if it has already been paid. */
  expirePage(sessionId: string): Promise<void>;
  /** Cancels a PaymentIntent from a donation made without a hosted page. */
  cancel(paymentIntentId: string): Promise<void>;
}

/**
 * Stripe's actual fee on a paid PaymentIntent, in US cents, or null while
 * Stripe has not settled it yet.
 */
export type FeeLookup = (paymentIntentId: string) => Promise<number | null>;

export const stripeFeeLookup: FeeLookup = async (paymentIntentId) => {
  const intent = await stripe().paymentIntents.retrieve(paymentIntentId, {
    expand: ["latest_charge.balance_transaction"],
  });
  const charge = intent.latest_charge;
  if (!charge || typeof charge === "string") return null;
  const balance = charge.balance_transaction;
  if (!balance || typeof balance === "string") return null;
  if (balance.currency === "usd") return balance.fee;
  // Settled in another currency: the fee is in that currency too. Gifts are
  // charged in dollars, so convert back with the rate Stripe used.
  if (!balance.exchange_rate) {
    throw new Error(`No exchange rate on ${balance.id} (${balance.currency})`);
  }
  return Math.round(balance.fee / balance.exchange_rate);
};

export const stripeGateway: PaymentGateway = {
  async createPage(input) {
    const metadata = { donationId: input.donationId };
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        submit_type: "donate",
        // No payment method list: Stripe offers every method switched on in
        // the Dashboard (Settings > Payment methods), Link and wallets
        // included. Bank debits settle days later; see webhook.ts.
        // Gifts are recorded in US dollars, so never offer a local currency.
        adaptive_pricing: { enabled: false },
        line_items: input.lines.map((line) => ({
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: line.amountCents,
            product_data: { name: line.name },
          },
        })),
        customer_email: input.email,
        client_reference_id: input.donationId,
        metadata,
        // The webhook finds the donation through the PaymentIntent.
        payment_intent_data: { metadata },
        // Stripe has no Urdu or Arabic; "auto" follows the browser.
        locale: input.language === "en" ? "en" : "auto",
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
        expires_at: Math.floor(input.expiresAt.getTime() / 1000),
      },
      // A retry of this call can never create a second page.
      { idempotencyKey: `checkout:${input.donationId}` },
    );
    if (!session.url) throw new Error("Checkout Session has no URL");
    return { id: session.id, url: session.url };
  },
  async pageUrl(id) {
    const session = await stripe().checkout.sessions.retrieve(id);
    return session.status === "open" ? session.url : null;
  },
  async expirePage(id) {
    const session = await stripe().checkout.sessions.retrieve(id);
    if (session.status === "expired") return;
    await stripe().checkout.sessions.expire(id);
  },
  async cancel(id) {
    await stripe().paymentIntents.cancel(id);
  },
};
