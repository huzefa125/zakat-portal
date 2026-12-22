import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { GET, POST } from "@/app/api/auth/[...all]/route";
import { db } from "@/lib/db";
import { currentAdmin } from "@/modules/admin";
import { currentDonor } from "@/modules/donors/session";
import { currentOrgUser } from "@/modules/orgs/access";

const mails: { to: string; text: string }[] = [];
vi.mock("@/lib/mail", () => ({
  sendMail: async (mail: { to: string; text: string }) => void mails.push(mail),
}));

// The headers of the page or action being served.
let pageHeaders = new Headers();
vi.mock("next/headers", () => ({ headers: async () => pageHeaders }));

const SITE = "http://localhost:3000";
const PASSWORD = "Correct-horse-1";
let email = "";

type Options = {
  form?: boolean;
  captcha?: boolean;
  cookie?: string;
  ip?: string;
  referer?: string;
};
const post = (path: string, body: Record<string, string>, o: Options = {}) =>
  POST(
    new Request(`${SITE}/api/auth${path}`, {
      method: "POST",
      headers: {
        origin: SITE,
        "x-real-ip": o.ip ?? "10.0.0.1",
        "content-type": o.form
          ? "application/x-www-form-urlencoded"
          : "application/json",
        ...(o.captcha === false ? {} : { "x-captcha-response": "ok" }),
        ...(o.cookie ? { cookie: o.cookie } : {}),
        ...(o.referer ? { referer: o.referer } : {}),
      },
      body: o.form
        ? new URLSearchParams(body).toString()
        : JSON.stringify(body),
    }),
  );
const open = (url: string, cookie = "") =>
  GET(new Request(url, { headers: { cookie, "x-real-ip": "10.0.0.1" } }));

const cookies = (response: Response) =>
  response.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
const signUp = (password = PASSWORD, callbackURL = "/") =>
  post("/sign-up/email", { name: "Test", email, password, callbackURL });
const signIn = (password = PASSWORD, o?: Options) =>
  post("/sign-in/email", { email, password }, o);
const lastLink = () => mails.at(-1)!.text.match(/http\S+/)![0];
const clearLimits = () => db().$executeRaw`DELETE FROM rate_limit`;
const logins = () =>
  db().loginEvent.findMany({
    where: { email },
    orderBy: { createdAt: "asc" },
    select: { success: true, reason: true },
  });

async function verifiedUser() {
  await signUp();
  await db().user.update({ where: { email }, data: { emailVerified: true } });
  await clearLimits();
  mails.length = 0;
}

beforeAll(() => {
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-0123456789-abcdefghij");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "test");
  vi.stubEnv("SITE_URL", SITE);
  vi.stubGlobal("fetch", async () => Response.json({ success: true }));
});
beforeEach(async () => {
  email = `auth-${randomUUID()}@example.test`;
  mails.length = 0;
  await clearLimits();
});
afterAll(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await db().$disconnect();
});

describe("sign-in limits", () => {
  it("does not let requests without a captcha lock the owner out", async () => {
    await verifiedUser();
    for (let i = 0; i < 12; i++) {
      const r = await signIn("wrong", { captcha: false, ip: "6.6.6.6" });
      expect(r.status).toBe(400);
    }
    expect((await signIn()).status).toBe(200);
    expect((await post("/request-password-reset", { email })).status).toBe(200);
  });

  it("does not let wrong guesses from elsewhere lock the owner out", async () => {
    await verifiedUser();
    for (let i = 0; i < 12; i++) await signIn("wrong", { ip: "6.6.6.6" });
    expect((await signIn()).status).toBe(200);
  });

  it.each([false, true])(
    "caps guesses at one account (form: %s)",
    async (form) => {
      await verifiedUser();
      for (let i = 0; i < 10; i++) {
        expect((await signIn("wrong", { form })).status).toBe(401);
      }
      expect((await signIn("wrong", { form })).status).toBe(429);
      // The right password is refused too, so guessing gives nothing away.
      expect((await signIn(PASSWORD, { form })).status).toBe(429);
      const rows = await logins();
      // Ten wrong ones, then a single row for all the blocked ones.
      expect(rows).toHaveLength(11);
      expect(rows.at(-1)).toEqual({
        success: false,
        reason: "Too many attempts",
      });
    },
  );

  it("caps guesses spread over many addresses", async () => {
    await verifiedUser();
    await db().$executeRaw`
      INSERT INTO rate_limit (key, points, expire)
      VALUES (${`signInAll:${email}`}, 100, ${Date.now() + 3_600_000})`;
    expect((await signIn("wrong", { ip: "8.8.8.8" })).status).toBe(429);
  });

  it("caps the emails sent to one address, whatever asks for them", async () => {
    await signUp();
    for (let i = 0; i < 12; i++) {
      const r = await signIn(PASSWORD, { form: true, ip: `10.1.0.${i}` });
      expect(r.status).toBe(403);
    }
    expect(mails).toHaveLength(6);
    // Password resets have their own allowance.
    await post("/request-password-reset", { email });
    expect(mails).toHaveLength(7);
  });

  it("emails the owner when their address signs up again", async () => {
    await verifiedUser();
    const again = (page: string) =>
      post(
        "/sign-up/email",
        { name: "Test", email, password: "Another-pass-2", callbackURL: "/" },
        { referer: `${SITE}${page}` },
      );
    // The page must not show that the account exists.
    expect((await again("/org/signup")).status).toBe(200);
    expect(mails).toHaveLength(1);
    expect(mails[0].to).toBe(email);
    expect(lastLink()).toBe(`${SITE}/org/login`);
    await again("/signup");
    expect(lastLink()).toBe(`${SITE}/login`);
    // The password is still the owner's.
    expect((await signIn("Another-pass-2")).status).toBe(401);
    expect((await signIn()).status).toBe(200);
  });

  it("tells a visitor who keeps asking for emails to stop", async () => {
    for (let i = 0; i < 5; i++) {
      const r = await post("/send-verification-email", { email });
      expect(r.status).toBe(200);
    }
    const r = await post("/send-verification-email", { email });
    expect(r.status).toBe(429);
  });

  it("logs a flood blocked by address once", async () => {
    for (let i = 0; i < 60; i++) {
      await post("/unknown", {}, { ip: "7.7.7.7" });
    }
    for (let i = 0; i < 3; i++) {
      expect((await signIn("x", { ip: "7.7.7.7" })).status).toBe(429);
    }
    expect(await logins()).toHaveLength(1);
  });
});

describe("email verification", () => {
  it("signs in and keeps the password in the browser that signed up", async () => {
    const jar = cookies(await signUp(PASSWORD, "/org/apply"));
    const r = await open(lastLink(), jar);
    expect(r.status).toBe(302);
    expect(r.headers.get("location")).toBe("/org/apply");
    expect(cookies(r)).toContain("session_token");
    expect((await signIn()).status).toBe(200);
  });

  it("keeps the password for a browser that signed in with it", async () => {
    await signUp();
    const jar = cookies(await signIn());
    const r = await open(lastLink(), jar);
    expect(r.headers.get("location")).toBe("/");
    expect((await signIn()).status).toBe(200);
  });

  it("drops a stranger's password and asks the owner for a new one", async () => {
    await signUp("Attacker-pass-1", "/org/apply");
    const link = lastLink();
    // The owner signs up too; the answer looks the same but proves nothing.
    const jar = cookies(await signUp());
    const r = await open(link, jar);
    const target = r.headers.get("location")!;
    expect(target).toMatch(/^\/org\/reset-password\?token=[\w-]+$/);
    expect((await signIn("Attacker-pass-1")).status).toBe(401);

    // A mail scanner may have opened the link first: it works again.
    const again = (await open(link)).headers.get("location")!;
    expect(again).toMatch(/^\/org\/reset-password\?token=[\w-]+$/);

    const token = new URL(target, SITE).searchParams.get("token")!;
    const set = await post("/reset-password", { token, newPassword: PASSWORD });
    expect(set.status).toBe(200);
    expect((await signIn()).status).toBe(200);
    expect((await signIn("Attacker-pass-1")).status).toBe(401);
    // With a password set, the old link does nothing more.
    expect((await open(link)).headers.get("location")).toBe("/org/apply");
  });

  it("counts a password set from an emailed link as verified", async () => {
    await signUp("Attacker-pass-1");
    await post("/request-password-reset", { email, redirectTo: "/x" });
    const token = lastLink().match(/reset-password\/([^?]+)/)![1];
    await post("/reset-password", { token, newPassword: PASSWORD });
    expect((await signIn()).status).toBe(200);
  });
});

describe("sessions", () => {
  it("stops a revoked session at once in every area", async () => {
    await verifiedUser();
    await db().user.update({ where: { email }, data: { isSuperAdmin: true } });
    pageHeaders = new Headers({ cookie: cookies(await signIn()) });
    const read = () =>
      Promise.all([currentAdmin(), currentOrgUser(), currentDonor()]);
    for (const user of await read()) expect(user?.email).toBe(email);
    await db().session.deleteMany({ where: { user: { email } } });
    expect(await read()).toEqual([null, null, null]);
  });
});

describe("login log with an authenticator app", () => {
  it("logs the password step, wrong codes and the finished sign-in", async () => {
    await verifiedUser();
    const session = cookies(await signIn());
    const enabled = await post(
      "/two-factor/enable",
      { password: PASSWORD },
      { cookie: session },
    );
    const { backupCodes } = (await enabled.json()) as { backupCodes: string[] };
    // Setting the app up is not a sign-in, so nothing is logged for it.
    await db().loginEvent.deleteMany({ where: { email } });
    await post(
      "/two-factor/verify-totp",
      { code: "000000" },
      { cookie: session },
    );
    expect(await logins()).toEqual([]);
    const { id } = await db().user.update({
      where: { email },
      data: { twoFactorEnabled: true },
    });
    await db().twoFactor.updateMany({
      where: { userId: id },
      data: { verified: true },
    });

    const step = await signIn();
    expect(await step.clone().json()).toMatchObject({
      twoFactorRedirect: true,
    });
    const cookie = cookies(step);
    const wrong = await post(
      "/two-factor/verify-totp",
      { code: "000000" },
      { cookie },
    );
    expect(wrong.status).toBe(401);
    const right = await post(
      "/two-factor/verify-backup-code",
      { code: backupCodes[0] },
      { cookie },
    );
    expect(right.status).toBe(200);
    expect(await logins()).toEqual([
      { success: false, reason: "Password correct, code needed" },
      { success: false, reason: "Wrong authenticator or backup code" },
      { success: true, reason: null },
    ]);
  });
});
