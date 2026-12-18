import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { createAuthMiddleware, isAPIError } from "better-auth/api";
import { captcha, twoFactor } from "better-auth/plugins";
import { recordLogin } from "@/modules/admin/login-events";
import { linkVerifiedDonor } from "@/modules/donors";
import { db } from "./db";
import { sendMail } from "./mail";
import { ipHeader } from "./request";
import { toLocale, translatorFor } from "./translate";

function languageOf(request?: Request) {
  const match = request?.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)NEXT_LOCALE=([a-z]+)/);
  return toLocale(match?.[1]);
}

async function sendAuthMail(
  kind: "verify" | "reset",
  to: string,
  url: string,
  request?: Request,
) {
  const t = await translatorFor(languageOf(request), "Email");
  await sendMail({
    to,
    subject: t(`${kind}Subject`),
    text: `${t(`${kind}Body`)}\n\n${url}`,
  });
}

/** Sent when an admin adds someone; the link sets their first password. */
async function sendInviteMail(
  user: { name: string; email: string },
  url: string,
) {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  await sendMail({
    to: user.email,
    subject: "You have been invited to Zakat Portal",
    text: [
      `Assalamu alaikum ${user.name},`,
      "",
      "An account has been made for you on Zakat Portal. Open this link to choose your password:",
      "",
      url,
      "",
      'The link works for one hour. If it has expired, use "Forgot password" with this email address:',
      `${site}/forgot-password`,
    ].join("\n"),
  });
}

function create() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  const turnstile = process.env.TURNSTILE_SECRET_KEY;
  if (!turnstile) throw new Error("TURNSTILE_SECRET_KEY is not set");

  return betterAuth({
    secret,
    baseURL: process.env.SITE_URL ?? "http://localhost:3000",
    database: prismaAdapter(db(), { provider: "postgresql" }),
    // A signed cookie holds the session for 5 minutes, so page views do not
    // each query the database. A revoked session can live that long.
    session: { cookieCache: { enabled: true, maxAge: 5 * 60 } },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      // An invite from an admin is a reset link marked "invite=1".
      sendResetPassword: ({ user, url }, request) =>
        url.includes(encodeURIComponent("invite=1"))
          ? sendInviteMail(user, url)
          : sendAuthMail("reset", user.email, url, request),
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
    // Limits are applied in the route handler, shared across processes.
    rateLimit: { enabled: false },
    advanced: { ipAddress: { ipAddressHeaders: [ipHeader] } },
    hooks: {
      // Every email sign-in, passed or failed, goes in the login log.
      // Attempts stopped by the captcha never reach here.
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const returned = ctx.context.returned;
        const failed = isAPIError(returned) ? returned : null;
        await recordLogin({
          email: String((ctx.body as { email?: unknown })?.email ?? ""),
          userId: ctx.context.newSession?.user.id,
          success: !failed && Boolean(ctx.context.newSession),
          status: failed?.statusCode,
          ipAddress: ctx.headers?.get(ipHeader)?.trim() || null,
          userAgent: ctx.headers?.get("user-agent") || null,
        });
      }),
    },
    plugins: [
      captcha({ provider: "cloudflare-turnstile", secretKey: turnstile }),
      // Authenticator-app codes. Required for admins (see requireAdmin);
      // anyone else may turn it on but does not have to.
      twoFactor({ issuer: "Zakat Portal" }),
    ],
  });
}

const globalForAuth = globalThis as unknown as {
  auth?: ReturnType<typeof create>;
};

export const auth = () => (globalForAuth.auth ??= create());
