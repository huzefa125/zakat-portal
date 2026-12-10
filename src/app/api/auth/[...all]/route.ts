import { auth } from "@/lib/auth";
import { allow } from "@/lib/rate-limit";
import { clientIp, ipHeader } from "@/lib/request";
import { recordLogin } from "@/modules/admin/login-events";

const sendsEmail =
  /\/(sign-up\/email|sign-in\/email|request-password-reset|send-verification-email)$/;

const tooMany = () =>
  Response.json({ code: "TOO_MANY_REQUESTS" }, { status: 429 });

const emailOf = async (request: Request) => {
  const body = await request
    .clone()
    .json()
    .catch(() => null);
  return typeof body?.email === "string" ? body.email : null;
};

/** A blocked sign-in never reaches the auth hook, so log it here. */
async function blocked(request: Request, pathname: string) {
  if (pathname.endsWith("/sign-in/email")) {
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
  if (!(await allow("auth", clientIp(request)))) {
    return blocked(request, pathname);
  }
  if (sendsEmail.test(pathname)) {
    const email = await emailOf(request);
    if (email && !(await allow("authEmail", email.trim().toLowerCase()))) {
      return blocked(request, pathname);
    }
  }
  return auth().handler(request);
}
