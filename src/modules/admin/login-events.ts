import { db } from "@/lib/db";

/** How long sign-in attempts are kept. */
export const LOGIN_LOG_DAYS = 90;

const REASONS: Record<number, string> = {
  401: "Wrong email or password",
  403: "Email not verified",
  429: "Too many attempts",
};

/**
 * The password was right, but the authenticator code has not been given yet.
 * Not a sign-in, and not counted as a failed one either.
 */
export const CODE_NEEDED = "Password correct, code needed";

/**
 * Saves one sign-in attempt. Called from the auth hook, so it never throws:
 * a logging problem must not block a login.
 */
export async function recordLogin(attempt: {
  email: string;
  userId?: string;
  success: boolean;
  status?: number;
  /** Replaces the reason worked out from the status. */
  reason?: string;
  ipAddress: string | null;
  userAgent: string | null;
}) {
  try {
    const email = attempt.email.trim().toLowerCase().slice(0, 254);
    const userId =
      attempt.userId ??
      (email
        ? (
            await db().user.findUnique({
              where: { email },
              select: { id: true },
            })
          )?.id
        : undefined);
    await db().loginEvent.create({
      data: {
        email,
        userId,
        success: attempt.success,
        reason: attempt.success
          ? null
          : (attempt.reason ??
            REASONS[attempt.status ?? 0] ??
            (attempt.status ? `Error ${attempt.status}` : "Failed")),
        ipAddress: attempt.ipAddress?.slice(0, 64),
        userAgent: attempt.userAgent?.slice(0, 400),
      },
    });
  } catch (error) {
    console.error("recordLogin", error);
  }
}

/** Deletes attempts older than the retention period. Run by the worker. */
export async function pruneLoginEvents() {
  const { count } = await db().loginEvent.deleteMany({
    where: {
      createdAt: { lt: new Date(Date.now() - LOGIN_LOG_DAYS * 86_400_000) },
    },
  });
  return count;
}
