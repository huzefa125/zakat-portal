import { auth } from "@/lib/auth";
import { allow } from "@/lib/rate-limit";
import { clientIp, ipHeader } from "@/lib/request";
import { recordLogin } from "@/modules/admin";

const tooMany = () =>
  Response.json({ code: "TOO_MANY_REQUESTS" }, { status: 429 });

const emailOf = async (request: Request) => {
  const body = await request
    .clone()
    .json()
    .catch(() => null);
  return typeof body?.email === "string" ? body.email : null;
};

/**
 * A blocked sign-in never reaches the auth hooks, so log it here. Only the
 * first one per IP, or a flood of them would fill the log.
 */
async function blocked(request: Request, pathname: string) {
  if (
    pathname.endsWith("/sign-in/email") &&
    (await allow("blockedLog", clientIp(request)))
  ) {
    await recordLogin({
      email: (await emailOf(request)) ?? "",
      success: false,
      status: 429,
      ipAddress: request.headers.get(ipHeader)?.trim() || null,
      userAgent: request.headers.get("user-agent"),
    });
  }
  return tooMany();
}

export async function GET(request: Request) {
  return auth().handler(request);
}

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname;
  // Signing out is harmless and must always work.
  if (pathname.endsWith("/sign-out")) return auth().handler(request);
  // Limits per account are in lib/auth-hooks.ts, after the captcha check.
  if (!(await allow("auth", clientIp(request)))) {
    return blocked(request, pathname);
  }
  return auth().handler(request);
}
