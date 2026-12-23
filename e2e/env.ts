import fs from "node:fs";
import path from "node:path";

/**
 * Settings for the end-to-end tests. They run their own copy of the site on
 * port 3200 with their own database, so they never touch your data, and every
 * email is saved as a file instead of being sent.
 */

// Tests and servers always run from the project folder.
const root = process.cwd();

/** A value from .env, without loading the whole file into the tests. */
function fromDotEnv(name: string) {
  const file = path.join(root, ".env");
  if (!fs.existsSync(file)) return "";
  const match = new RegExp(`^${name}="?([^"\\r\\n]*)`, "m").exec(
    fs.readFileSync(file, "utf8"),
  );
  return match?.[1] ?? "";
}

export const PORT = 3200;
export const BASE = `http://localhost:${PORT}`;

/** Same Postgres as local development, but its own database. */
const localDb = new URL(
  process.env.E2E_DATABASE_URL ||
    fromDotEnv("DATABASE_URL") ||
    "postgresql://zakat:zakat_local@localhost:5433/zakat",
);
const e2eDb = new URL(localDb);
e2eDb.pathname = "/zakat_e2e";
export const DATABASE_URL = e2eDb.toString();
/** Used only to create and drop the test database. */
export const ADMIN_DATABASE_URL = localDb.toString();

export const MAIL_DIR = "e2e/.files/mail";
export const MAIL_PATH = path.join(root, MAIL_DIR);
export const FILES_PATH = path.join(root, "e2e/.files");

export const ADMIN = {
  email: "admin@e2e.test",
  password: "E2e-admin-pass-2026!",
  name: "Test Admin",
};

/** File ids of seeded documents, which were never really uploaded. */
export const SEEDED = "e2e-seed/";

export const PASSWORD = "E2e-user-pass-2026!";

/** Signs the fake Stripe events the tests send to the webhook. */
export const WEBHOOK_SECRET = "whsec_e2e_local_only";

// Only a Stripe test key is ever used; anything else turns checkout off.
const stripeKey = fromDotEnv("STRIPE_SECRET_KEY");
export const STRIPE_TEST_KEY = stripeKey.startsWith("sk_test_")
  ? stripeKey
  : "";

// Document uploads go to Cloudinary. The tests delete what they upload.
export const CLOUDINARY_URL = fromDotEnv("CLOUDINARY_URL");

/** The environment both test servers run with. */
export const serverEnv: Record<string, string> = {
  NEXT_DIST_DIR: ".next-e2e",
  DATABASE_URL,
  SITE_URL: BASE,
  BETTER_AUTH_SECRET: "e2e-only-secret-not-used-anywhere-else-0123456789",
  // Cloudflare's test keys: the captcha always passes.
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "1x00000000000000000000AA",
  TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  // Every email is saved as a file, whatever else is set.
  MAIL_TO_FILES: "1",
  MAIL_DIR,
  // The test admin signs in with a password only.
  ADMIN_2FA_OPTIONAL: "1",
  BREVO_API_KEY: "",
  SMTP_HOST: "",
  STRIPE_SECRET_KEY: STRIPE_TEST_KEY,
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  CLOUDINARY_URL,
  // 32 zero bytes: fine for throwaway test data only.
  ORG_BANK_KEY: Buffer.alloc(32).toString("base64"),
  CONTACT_EMAIL: "contact@e2e.test",
  ORG_NAME: "The Hope Good (test)",
  ORG_EIN: "00-0000000",
};
