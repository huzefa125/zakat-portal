import { allow } from "@/lib/rate-limit";
import { buildReceipt, ownGift } from "@/modules/donations";
import { currentDonor } from "@/modules/donors/session";
import { fail, pdfResponse } from "@/lib/pdf-response";

/** Downloads the receipt of one of the signed-in donor's paid gifts. */
export async function GET(
  request: Request,
  { params }: RouteContext<"/api/donations/[id]/receipt">,
) {
  const donor = await currentDonor(request.headers);
  if (!donor) return fail("LOGIN_REQUIRED", 401);
  if (!(await allow("receiptPdf", donor.id))) {
    return fail("TOO_MANY_REQUESTS", 429);
  }

  const { id } = await params;
  const gift = await ownGift(donor.id, id);
  if (!gift) return fail("NOT_FOUND", 404);

  try {
    const receipt = await buildReceipt(gift);
    return pdfResponse(receipt.pdf, receipt.filename);
  } catch (error) {
    console.error("Receipt download failed", error);
    return fail("SERVER_ERROR", 500);
  }
}
