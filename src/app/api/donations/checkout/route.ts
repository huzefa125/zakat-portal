import { auth } from "@/lib/auth";
import { allow } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { verifyTurnstile } from "@/lib/turnstile";
import {
  CheckoutRejected,
  checkoutSchema,
  startCheckout,
  stripeGateway,
} from "@/modules/donations";

const fail = (error: string, status: number) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!(await allow("checkout", ip))) return fail("TOO_MANY_REQUESTS", 429);

  // A cross-site form cannot send JSON without a CORS preflight.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("INVALID_REQUEST", 400);
  }
  const body = await request.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) return fail("INVALID_REQUEST", 400);

  const token =
    typeof body.turnstileToken === "string" ? body.turnstileToken : "";
  if (!(await verifyTurnstile(token, ip))) return fail("CAPTCHA_FAILED", 400);

  if (!process.env.STRIPE_SECRET_KEY) {
    return fail("PAYMENTS_NOT_CONFIGURED", 503);
  }

  const session = await auth().api.getSession({ headers: request.headers });
  const donor = session?.user.emailVerified
    ? {
        userId: session.user.id,
        email: session.user.email,
        name: session.user.name,
      }
    : null;

  try {
    return Response.json(
      await startCheckout(parsed.data, donor, stripeGateway),
    );
  } catch (error) {
    if (error instanceof CheckoutRejected) {
      return fail(error.code, error.code === "LOGIN_REQUIRED" ? 403 : 400);
    }
    console.error("Checkout failed", error);
    return fail("SERVER_ERROR", 500);
  }
}
