import { enqueueReceiptCopy } from "@/lib/queue";
import { allow } from "@/lib/rate-limit";
import { ownGift } from "@/modules/donations";
import { currentDonor } from "@/modules/donors/session";
import { fail } from "@/lib/pdf-response";

/** Emails another copy of a receipt to the signed-in donor. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/donations/[id]/receipt-email">,
) {
  // A cross-site form cannot send JSON without a CORS preflight.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("INVALID_REQUEST", 400);
  }
  const donor = await currentDonor(request.headers);
  if (!donor) return fail("LOGIN_REQUIRED", 401);
  if (!(await allow("receiptEmail", donor.id))) {
    return fail("TOO_MANY_REQUESTS", 429);
  }

  const { id } = await params;
  if (!(await ownGift(donor.id, id))) return fail("NOT_FOUND", 404);

  await enqueueReceiptCopy(id);
  return Response.json({ queued: true }, { status: 202 });
}
