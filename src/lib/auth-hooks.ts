import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
  isAPIError,
} from "better-auth/api";
import { generateRandomString, verifyJWT } from "better-auth/crypto";
import { CODE_NEEDED, recordLogin } from "@/modules/admin/login-events";
import { allow } from "./rate-limit";
import { clientIp, ipHeader } from "./request";

/** Endpoints that send an email to whatever address they are given. */
const EMAIL_REQUESTS = ["/request-password-reset", "/send-verification-email"];
const CODE_CHECKS = [
  "/two-factor/verify-totp",
  "/two-factor/verify-backup-code",
];

const emailIn = (body: unknown) =>
  String((body as { email?: unknown } | undefined)?.email ?? "")
    .trim()
    .toLowerCase();

const visitor = (headers: Headers | undefined) => ({
  ipAddress: headers?.get(ipHeader)?.trim() || null,
  userAgent: headers?.get("user-agent") || null,
});

/** Who is typing an authenticator code to finish signing in. */
const codeUsers = new WeakMap<Request, { id: string; email: string }>();

/**
 * Remembers which account this browser signed up for, or knows the password
 * of. See `beforeAuth` for why that matters when the email is verified.
 */
const SIGN_UP_COOKIE = "sign_up";
const SIGN_UP_COOKIE_AGE = 7 * 24 * 60 * 60;

/** The account an emailed verification link is for. */
async function linkUserId(token: unknown, secret: string) {
  if (typeof token !== "string") return null;
  const link = await verifyJWT<{ userId?: string; updateTo?: string }>(
    token,
    secret,
  );
  return link?.userId && !link.updateTo ? link.userId : null;
}

/**
 * Runs before every auth endpoint. The captcha has already passed and the body
 * is parsed here, so the limits cannot be used up without a captcha or dodged
 * by sending the form in another format.
 */
export const beforeAuth = createAuthMiddleware(async (ctx) => {
  // Calls from our own server code (invites, tests) are not limited.
  if (!ctx.request) return;

  if (ctx.path === "/sign-in/email") {
    const email = emailIn(ctx.body);
    const ip = clientIp(ctx.request);
    if (
      !(await allow("signIn", `${email}|${ip}`)) ||
      !(await allow("signInAll", email))
    ) {
      if (await allow("blockedLog", ip)) {
        await recordLogin({
          email,
          success: false,
          status: 429,
          ...visitor(ctx.headers),
        });
      }
      throw new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_REQUESTS" });
    }
    return;
  }

  if (EMAIL_REQUESTS.includes(ctx.path)) {
    const key = `${ctx.path}|${emailIn(ctx.body)}|${clientIp(ctx.request)}`;
    if (!(await allow("emailRequest", key))) {
      throw new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_REQUESTS" });
    }
    return;
  }

  // Anyone can sign up with someone else's email and a password of their own.
  // Opening the link proves who owns the email, not who chose the password. So
  // unless this browser is the one that chose it, the password is dropped
  // before the account becomes usable, and `afterAuth` asks for a new one.
  if (ctx.path === "/verify-email") {
    const userId = await linkUserId(ctx.query?.token, ctx.context.secret);
    if (!userId) return;
    const user = await ctx.context.internalAdapter.findUserById(userId);
    if (!user || user.emailVerified) return;
    const cookie = ctx.context.createAuthCookie(SIGN_UP_COOKIE);
    const knows = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
    if (knows === userId) return;
    await ctx.context.adapter.deleteMany({
      model: "account",
      where: [
        { field: "userId", value: userId },
        { field: "providerId", value: "credential" },
      ],
    });
    return;
  }

  if (CODE_CHECKS.includes(ctx.path)) {
    // Signed in already: this is setting the app up, not signing in.
    if (await getSessionFromCtx(ctx, { disableCookieCache: true })) return;
    const cookie = ctx.context.createAuthCookie("two_factor");
    const id = await ctx.getSignedCookie(cookie.name, ctx.context.secret);
    if (!id) return;
    const pending = await ctx.context.internalAdapter.findVerificationValue(id);
    const user =
      pending &&
      (await ctx.context.internalAdapter.findUserById(pending.value));
    if (user) codeUsers.set(ctx.request, { id: user.id, email: user.email });
  }
});

/** Runs after every auth endpoint, before the plugins' own hooks. */
export const afterAuth = createAuthMiddleware(async (ctx) => {
  const { returned } = ctx.context;
  const remember = async (userId: string) => {
    const cookie = ctx.context.createAuthCookie(SIGN_UP_COOKIE, {
      maxAge: SIGN_UP_COOKIE_AGE,
    });
    await ctx.setSignedCookie(
      cookie.name,
      userId,
      ctx.context.secret,
      cookie.attributes,
    );
  };

  if (ctx.path === "/sign-up/email" && !isAPIError(returned)) {
    // For an email that is already taken this is a made-up id, which matches
    // no account and gives nothing away.
    const id = (returned as { user?: { id?: string } } | undefined)?.user?.id;
    if (id) await remember(id);
    return;
  }

  // The password was right but the email is not verified: a new link was sent.
  if (
    ctx.path === "/sign-in/email" &&
    isAPIError(returned) &&
    returned.body?.code === "EMAIL_NOT_VERIFIED"
  ) {
    const found = await ctx.context.internalAdapter.findUserByEmail(
      emailIn(ctx.body),
    );
    if (found) await remember(found.user.id);
    return;
  }

  // Verified, but without a password (see beforeAuth): choose one now. Opening
  // the link again leads here too, as mail scanners often open links first.
  if (ctx.path === "/verify-email") {
    const userId = await linkUserId(ctx.query?.token, ctx.context.secret);
    if (!userId) return;
    const { internalAdapter } = ctx.context;
    const user = await internalAdapter.findUserById(userId);
    if (!user?.emailVerified) return;
    const accounts = await internalAdapter.findAccounts(userId);
    if (accounts.length) return;
    const token = generateRandomString(24);
    await internalAdapter.createVerificationValue({
      value: userId,
      identifier: `reset-password:${token}`,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    const area = /^\/org(\/|$)/.test(String(ctx.query?.callbackURL ?? ""))
      ? "/org"
      : "";
    throw ctx.redirect(`${area}/reset-password?token=${token}`);
  }
});

/**
 * Puts every email sign-in, passed or failed, in the login log. Listed after
 * the twoFactor plugin, so it sees whether a code is still needed. Attempts
 * stopped by the captcha never reach here.
 */
export const loginLog = {
  id: "login-log",
  hooks: {
    after: [
      {
        matcher: (ctx) => ctx.path === "/sign-in/email",
        handler: createAuthMiddleware(async (ctx) => {
          const { returned, newSession } = ctx.context;
          const failed = isAPIError(returned) ? returned : null;
          const codeNeeded = Boolean(
            !failed &&
            (returned as { twoFactorRedirect?: boolean } | undefined)
              ?.twoFactorRedirect,
          );
          await recordLogin({
            email: emailIn(ctx.body),
            userId: newSession?.user.id,
            success: !failed && !codeNeeded && Boolean(newSession),
            status: failed?.statusCode,
            reason: codeNeeded ? CODE_NEEDED : undefined,
            ...visitor(ctx.headers),
          });
        }),
      },
      {
        matcher: (ctx) => CODE_CHECKS.includes(ctx.path ?? ""),
        handler: createAuthMiddleware(async (ctx) => {
          const user = ctx.request && codeUsers.get(ctx.request);
          if (!user) return;
          const { returned } = ctx.context;
          const failed = isAPIError(returned) ? returned : null;
          await recordLogin({
            email: user.email,
            userId: user.id,
            success: !failed,
            status: failed?.statusCode,
            reason:
              failed?.statusCode === 401
                ? "Wrong authenticator or backup code"
                : failed?.statusCode === 400
                  ? "Too many wrong codes"
                  : undefined,
            ...visitor(ctx.headers),
          });
        }),
      },
    ],
  },
} satisfies BetterAuthPlugin;
