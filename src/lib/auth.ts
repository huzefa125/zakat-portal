import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { captcha, twoFactor } from "better-auth/plugins";
import { linkVerifiedDonor } from "@/modules/donors";
import { afterAuth, beforeAuth, loginLog } from "./auth-hooks";
import { db } from "./db";
import { sendMail } from "./mail";
import { mailLayout } from "./mail-layout";
import { requireSafeSettings } from "./production-check";
import { allow } from "./rate-limit";
import { ipHeader } from "./request";
import { toLocale, translatorFor } from "./translate";

function languageOf(request?: Request) {
  const match = request?.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)NEXT_LOCALE=([a-z]+)/);
  return toLocale(match?.[1]);
}

async function sendAuthMail(
  kind: "verify" | "reset" | "exists",
  to: string,
  url: string,
  request?: Request,
) {
  // Over the limit, the page still says "check your email": the emails already
  // sent work, and an error would show that the account exists.
  if (request && !(await allow("authEmail", `${kind}:${to.toLowerCase()}`)))
    return;
  const locale = languageOf(request);
  const t = await translatorFor(locale, "Email");
  await sendMail({
    to,
    subject: t(`${kind}Subject`),
    ...mailLayout({
      locale,
      heading: t(`${kind}Subject`),
      paragraphs: [t(`${kind}Body`)],
      button: { label: t(`${kind}Button`), url },
      note: t(`${kind}Note`),
    }),
  });
}

/**
 * Signing up with an email that has an account looks the same on the page as
 * a new sign-up, so nobody can test which emails are registered. The owner of
 * the address is told by email instead of waiting for a link.
 */
function sendExistsMail(to: string, request?: Request) {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  const from = request?.headers.get("referer") ?? "";
  const page = from.startsWith(`${site}/org/`) ? "/org/login" : "/login";
  return sendAuthMail("exists", to, `${site}${page}`, request);
}

/** Sent when an admin adds someone; the link sets their first password. */
async function sendInviteMail(
  user: { name: string; email: string },
  url: string,
  request?: Request,
) {
  // Admins send invites from the server, without a request. Anything else is a
  // visitor who put the invite mark on a reset link.
  if (request && !(await allow("authEmail", `reset:${user.email}`))) return;
  await sendMail({
    to: user.email,
    subject: "You have been invited to The Hope Good",
    ...mailLayout({
      heading: "You have been invited",
      paragraphs: [
        `Assalamu alaikum ${user.name},`,
        "An account has been made for you on The Hope Good. Choose a password to start using it.",
      ],
      button: { label: "Choose your password", url },
      note: 'The button works for one hour. If it has expired, use "Forgot password" on the login page with this email address.',
    }),
  });
}

function create() {
  requireSafeSettings();
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  const turnstile = process.env.TURNSTILE_SECRET_KEY;
  if (!turnstile) throw new Error("TURNSTILE_SECRET_KEY is not set");

  return betterAuth({
    secret,
    baseURL: process.env.SITE_URL ?? "http://localhost:3000",
    database: prismaAdapter(db(), { provider: "postgresql" }),
    // A signed cookie holds the session for 5 minutes, so page views do not
    // each query the database. A revoked session can live that long there, so
    // every access check reads the session itself (disableCookieCache).
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      onExistingUserSignUp: ({ user }, request) =>
        sendExistsMail(user.email, request),
      // An invite from an admin is a reset link marked "invite=1".
      sendResetPassword: ({ user, url }, request) =>
        url.includes(encodeURIComponent("invite=1"))
          ? sendInviteMail(user, url, request)
          : sendAuthMail("reset", user.email, url, request),
      // The link came by email, so using it proves the address as well.
      onPasswordReset: async ({ user }) => {
        if (user.emailVerified) return;
        await db().user.update({
          where: { id: user.id },
          data: { emailVerified: true },
        });
        await linkVerifiedDonor(user);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }, request) =>
        sendAuthMail("verify", user.email, url, request),
      afterEmailVerification: async (user) => {
        await linkVerifiedDonor(user);
      },
    },
    // Limits are applied in the route handler and the hooks, shared across
    // processes.
    rateLimit: { enabled: false },
    advanced: { ipAddress: { ipAddressHeaders: [ipHeader] } },
    hooks: { before: beforeAuth, after: afterAuth },
    plugins: [
      captcha({ provider: "cloudflare-turnstile", secretKey: turnstile }),
      // Authenticator-app codes. Required for admins (see requireAdmin);
      // anyone else may turn it on but does not have to.
      twoFactor({ issuer: "The Hope Good" }),
      // Must stay after twoFactor.
      loginLog,
    ],
  });
}

const globalForAuth = globalThis as unknown as {
  auth?: ReturnType<typeof create>;
};

export const auth = () => (globalForAuth.auth ??= create());
