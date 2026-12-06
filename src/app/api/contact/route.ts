import { allow } from "@/lib/rate-limit";
import { clientIp } from "@/lib/request";
import { verifyTurnstile } from "@/lib/turnstile";
import {
  contactInbox,
  contactSchema,
  sendContactMessage,
} from "@/modules/contact";

const fail = (error: string, status: number) =>
  Response.json({ error }, { status });

export async function POST(request: Request) {
  const ip = clientIp(request);
  if (!(await allow("contact", ip))) return fail("TOO_MANY_REQUESTS", 429);

  // A cross-site form cannot send JSON without a CORS preflight.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("INVALID_REQUEST", 400);
  }
  const body = await request.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) return fail("INVALID_REQUEST", 400);

  const token =
    typeof body.turnstileToken === "string" ? body.turnstileToken : "";
  if (!(await verifyTurnstile(token, ip))) return fail("CAPTCHA_FAILED", 400);

  const inbox = contactInbox();
  if (!inbox) return fail("NOT_CONFIGURED", 503);

  try {
    await sendContactMessage(parsed.data, inbox);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Contact message failed", error);
    return fail("SERVER_ERROR", 500);
  }
}
