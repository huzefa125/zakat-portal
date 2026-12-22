import { Pool } from "pg";
import { RateLimiterPostgres } from "rate-limiter-flexible";

const rules = {
  checkout: { points: 10, duration: 10 * 60 },
  // Per IP. Room for many donors behind one shared address (mosque, office,
  // mobile carrier); guessing at one account is capped by signIn instead.
  auth: { points: 60, duration: 10 * 60 },
  // Per account and IP, so nobody can use up the owner's own tries.
  signIn: { points: 10, duration: 60 * 60 },
  // Per account from everywhere: caps guessing spread over many addresses.
  signInAll: { points: 100, duration: 60 * 60 },
  // Per address and IP: how often one visitor can ask for an email.
  emailRequest: { points: 5, duration: 60 * 60 },
  // Per address and kind of email, counted when one is really sent. Stops the
  // sign-up, sign-in and reset forms being used to flood one inbox.
  authEmail: { points: 6, duration: 60 * 60 },
  // Per IP. Only the first blocked sign-in goes in the login log.
  blockedLog: { points: 1, duration: 10 * 60 },
  contact: { points: 5, duration: 60 * 60 },
  // Per account. Each receipt or statement download prints a PDF.
  receiptPdf: { points: 30, duration: 10 * 60 },
  // Per account. Stops "Email me this receipt" flooding the donor's inbox.
  receiptEmail: { points: 5, duration: 60 * 60 },
  // Per account. Changes to monthly gifts each call Stripe.
  recurring: { points: 20, duration: 60 * 60 },
  // Per organization. Every document, ID and photo is stored on Cloudinary.
  orgUpload: { points: 30, duration: 60 * 60 },
} as const;

const globalForLimits = globalThis as unknown as {
  limitPool?: Pool;
  limiters?: Map<string, RateLimiterPostgres>;
};

function limiter(name: keyof typeof rules) {
  const pool = (globalForLimits.limitPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,
  }));
  const limiters = (globalForLimits.limiters ??= new Map());
  let found = limiters.get(name);
  if (!found) {
    found = new RateLimiterPostgres({
      storeClient: pool,
      storeType: "pool",
      tableName: "rate_limit",
      tableCreated: true,
      keyPrefix: name,
      ...rules[name],
    });
    limiters.set(name, found);
  }
  return found as RateLimiterPostgres;
}

/** Counts one attempt, shared across all web processes. */
export async function allow(name: keyof typeof rules, key: string) {
  try {
    await limiter(name).consume(key);
    return true;
  } catch (error) {
    // A broken store throws an Error; "limit reached" is a plain result object.
    // Not checked with instanceof, which fails across Next's module copies.
    if (error instanceof Error) throw error;
    return false;
  }
}
