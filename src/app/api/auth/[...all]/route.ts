import { auth } from "@/lib/auth";
import { allow } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";

const sendsEmail =
  /\/(sign-up\/email|sign-in\/email|request-password-reset|send-verification-email)$/;

const tooMany = () =>
  Response.json({ code: "TOO_MANY_REQUESTS" }, { status: 429 });

export async function GET(request: Request) {
  return auth().handler(request);
}

export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname;
  // Signing out is harmless and must always work.
  if (pathname.endsWith("/sign-out")) return auth().handler(request);
  if (!(await allow("auth", clientIp(request)))) return tooMany();
  if (sendsEmail.test(pathname)) {
    const body = await request
      .clone()
      .json()
      .catch(() => null);
    const email = typeof body?.email === "string" ? body.email : null;
    if (email && !(await allow("authEmail", email.trim().toLowerCase()))) {
      return tooMany();
    }
  }
  return auth().handler(request);
}
