import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  test as base,
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { Client } from "pg";
import Stripe from "stripe";
import {
  ADMIN,
  DATABASE_URL,
  FILES_PATH,
  MAIL_PATH,
  PASSWORD,
  SEEDED,
  WEBHOOK_SECRET,
} from "./env";

export { expect };

// ---------- Database ----------

let client: Client | null = null;

/** Runs SQL against the test database and returns the rows. */
export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (!client) {
    client = new Client({ connectionString: DATABASE_URL });
    await client.connect();
  }
  return (await client.query(text, params)).rows as T[];
}

/** Every visitor in the tests shares one address, so limits are cleared often. */
export const resetLimits = () => sql(`delete from rate_limit`);

/** A short unique suffix for names and emails. */
export const stamp = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

export const one = async <T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
) => (await sql<T>(text, params))[0];

// ---------- Seed data ----------

export type Login = { id: string; email: string; password: string };

export async function seedUser(
  options: {
    email?: string;
    name?: string;
    password?: string;
    verified?: boolean;
    roleId?: string | null;
  } = {},
): Promise<Login> {
  const id = randomUUID();
  const email = options.email ?? `user-${stamp()}@example.test`;
  const password = options.password ?? PASSWORD;
  await sql(
    `insert into "User" (id, name, email, "emailVerified", "roleId", "updatedAt")
     values ($1, $2, $3, $4, $5, now())`,
    [
      id,
      options.name ?? "Test User",
      email,
      options.verified ?? true,
      options.roleId ?? null,
    ],
  );
  await sql(
    `insert into "Account" (id, "userId", "accountId", "providerId", password, "updatedAt")
     values ($1, $2, $2, 'credential', $3, now())`,
    [randomUUID(), id, await hashPassword(password)],
  );
  return { id, email, password };
}

export async function seedRole(name: string, permissions: string[]) {
  const id = randomUUID();
  await sql(
    `insert into "Role" (id, name, description, permissions, "updatedAt")
     values ($1, $2, '', $3, now())`,
    [id, name, permissions],
  );
  return id;
}

export type SeededOrg = { id: string; name: string; user: Login };

/** An organization with a signed-in owner, as if it had been through review. */
export async function seedOrg(
  options: { country?: "US" | "IN"; status?: string; name?: string } = {},
): Promise<SeededOrg> {
  const s = stamp();
  const country = options.country ?? "US";
  const name = options.name ?? `Seeded Relief ${s}`;
  const user = await seedUser({
    email: `org-${s}@example.test`,
    name: "Org Owner",
  });
  const id = randomUUID();
  await sql(
    `insert into "Organization" (id, status, name, country, address, "registrationNumber",
       phone, email, "bankAccountName", "bankName", "bankAccountLast4", "bankCode",
       "submittedAt", "reviewedAt", "updatedAt")
     values ($1, $2, $3, $4, '1 Test Street', 'REG-1', '+1 555 0100', $5, $3,
       'Test Bank', '6789', '021000021', now(), now(), now())`,
    [id, options.status ?? "APPROVED", name, country, user.email],
  );
  await sql(
    `insert into "OrgMember" (id, "organizationId", "userId", role) values ($1, $2, $3, 'OWNER')`,
    [randomUUID(), id, user.id],
  );
  await sql(
    `insert into "OrgPerson" (id, "organizationId", name, role, "idFileId", "idFileName")
     values ($1, $2, 'Seeded Trustee', 'TRUSTEE', $3, 'id.png')`,
    [randomUUID(), id, `${SEEDED}${s}-id`],
  );
  return { id, name, user };
}

export type SeededCampaign = { id: string; slug: string; title: string };

export async function seedCampaign(
  options: {
    organizationId?: string | null;
    review?: "APPROVED" | "PENDING" | "CHANGES";
    isActive?: boolean;
    title?: string;
    goalCents?: number;
  } = {},
): Promise<SeededCampaign> {
  const s = stamp();
  const title = options.title ?? `Seeded campaign ${s}`;
  const slug = `seeded-${s}`;
  const id = randomUUID();
  await sql(
    `insert into "Campaign" (id, slug, title, description, "goalCents", "isActive",
       "organizationId", review, category, "updatedAt")
     values ($1, $2, $3, $4, $5, $6, $7, $8, 'FUQARA', now())`,
    [
      id,
      slug,
      JSON.stringify({ en: title }),
      JSON.stringify({ en: `Story for ${title}.` }),
      options.goalCents ?? 500_000,
      options.isActive ?? true,
      options.organizationId ?? null,
      options.review ?? "APPROVED",
    ],
  );
  return { id, slug, title };
}

/** A donation waiting for payment, as checkout leaves it. */
export async function seedPendingDonation(options: {
  email: string;
  amountCents: number;
  campaignId?: string | null;
}) {
  const donor = await one<{ id: string }>(
    `insert into "Donor" (id, email, name, "updatedAt") values ($1, $2, 'Test Donor', now())
     on conflict (email) do update set name = excluded.name returning id`,
    [randomUUID(), options.email.toLowerCase()],
  );
  const id = randomUUID();
  await sql(
    `insert into "Donation" (id, "donorId", "campaignId", "donorName", "checkoutId",
       "amountCents", "isGuest", language, category, "updatedAt")
     values ($1, $2, $3, 'Test Donor', $4, $5, true, 'en', 'FUQARA', now())`,
    [
      id,
      donor.id,
      options.campaignId ?? null,
      randomUUID(),
      options.amountCents,
    ],
  );
  return id;
}

// ---------- Stripe ----------

const stripe = new Stripe("sk_test_unused");

/** Sends the webhook a Stripe event signed with the test secret. */
export async function sendStripeEvent(
  request: APIRequestContext,
  type: string,
  object: Record<string, unknown>,
) {
  const payload = JSON.stringify({
    id: `evt_e2e_${stamp()}`,
    object: "event",
    type,
    created: Math.floor(Date.now() / 1000),
    api_version: "2025-01-01",
    livemode: false,
    data: { object },
  });
  const header = stripe.webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET,
  });
  return request.post("/api/stripe/webhook", {
    data: payload,
    headers: { "content-type": "application/json", "stripe-signature": header },
  });
}

// ---------- Email ----------

/** Decodes the quoted-printable text of a saved email. */
const readMail = (file: string) =>
  fs
    .readFileSync(file, "utf8")
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-F]{2})/g, (_, hex: string) =>
      String.fromCharCode(parseInt(hex, 16)),
    );

/** The newest saved email to an address since a time that matches, or null. */
export async function mailTo(
  address: string,
  since: number,
  match: RegExp = /./,
  waitMs = 20_000,
) {
  const until = Date.now() + waitMs;
  do {
    if (fs.existsSync(MAIL_PATH)) {
      const files = fs
        .readdirSync(MAIL_PATH)
        .filter((f) => Number(f.split("-")[0]) >= since - 1000)
        .sort()
        .reverse();
      for (const f of files) {
        const text = readMail(path.join(MAIL_PATH, f));
        const to = /^To: (.*)$/im.exec(text)?.[1] ?? "";
        if (
          to.toLowerCase().includes(address.toLowerCase()) &&
          match.test(text)
        )
          return text;
      }
    }
    await new Promise((r) => setTimeout(r, 400));
  } while (Date.now() < until);
  return null;
}

/** The first link in an email whose path matches. */
export function linkIn(mail: string | null, pathPattern: RegExp) {
  for (const [url] of (mail ?? "").matchAll(/https?:\/\/[^\s"'<>]+/g)) {
    const clean = url.replace(/&amp;/g, "&");
    if (pathPattern.test(new URL(clean).pathname)) return clean;
  }
  return null;
}

// ---------- Pages ----------

/** Waits for the captcha to fill in (the test key passes) and clicks. */
export async function submitWithCaptcha(page: Page, name: string | RegExp) {
  const button = page.getByRole("button", { name });
  await expect(button).toBeEnabled({ timeout: 45_000 });
  await button.click();
}

export async function signIn(
  page: Page,
  login: { email: string; password: string },
  where = "/org/login",
) {
  await page.goto(where);
  await page.fill("#email", login.email);
  await page.fill("#password", login.password);
  await submitWithCaptcha(page, "Sign in");
  await page.waitForURL((u) => !u.pathname.endsWith("/login"));
}

/** Picks a choice in one of the site's styled dropdowns. */
export async function pick(page: Page, id: string, option: string | RegExp) {
  await page.locator(`#${id}`).click();
  await page.getByRole("option", { name: option }).first().click();
}

/** The main content once the page has finished loading. */
export async function mainText(page: Page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await expect(page.locator("main").first()).not.toContainText(/^Loading/, {
    timeout: 15_000,
  });
  return (await page.locator("main").first().innerText()).replace(/\s+/g, " ");
}

/** A small test file: a real PDF, a real PNG, or a fake "PDF". */
export function testFile(name: string, kind: "pdf" | "png" | "fake" = "pdf") {
  fs.mkdirSync(FILES_PATH, { recursive: true });
  const file = path.join(FILES_PATH, name);
  if (kind === "pdf")
    fs.writeFileSync(file, "%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
  else if (kind === "png")
    fs.writeFileSync(
      file,
      Buffer.from(
        "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489" +
          "0000000d49444154789c6360000002000154a24f5d0000000049454e44ae426082",
        "hex",
      ),
    );
  else fs.writeFileSync(file, "MZ this is not a document");
  return file;
}

// ---------- Fixtures ----------

const pageErrors: string[] = [];

/** A new signed-out browser window whose script errors fail the test. */
export async function newPage(browser: Browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on("pageerror", (e) => pageErrors.push(e.message));
  return page;
}

export const test = base.extend<{ checks: void; admin: Page }>({
  checks: [
    async ({ page }, run) => {
      pageErrors.length = 0;
      page.on("pageerror", (e) => pageErrors.push(e.message));
      await resetLimits();
      await run();
      expect(pageErrors, "no script errors in the browser").toEqual([]);
    },
    { auto: true },
  ],
  /** A window signed in as the super admin. */
  admin: async ({ browser }, run) => {
    const page = await newPage(browser);
    await signIn(page, ADMIN, "/admin/login");
    await run(page);
    await page.context().close();
  },
});
