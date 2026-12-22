import { fail } from "@/lib/pdf-response";
import { allow } from "@/lib/rate-limit";
import {
  cardUpdateUrl,
  RecurringRejected,
  stripeRecurringGateway,
} from "@/modules/donations";
import { currentDonor } from "@/modules/donors/session";

/** Stripe's page for replacing the card a monthly gift is paid with. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/recurring/[id]/card">,
) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("INVALID_REQUEST", 400);
  }
  const donor = await currentDonor(request.headers);
  if (!donor) return fail("LOGIN_REQUIRED", 401);
  if (!(await allow("recurring", donor.id))) {
    return fail("TOO_MANY_REQUESTS", 429);
  }
  const { id } = await params;
  try {
    const url = await cardUpdateUrl(donor.id, id, stripeRecurringGateway);
    return Response.json({ url });
  } catch (error) {
    if (error instanceof RecurringRejected) {
      return fail(error.code, error.code === "NOT_FOUND" ? 404 : 400);
    }
    console.error(`Card update for monthly gift ${id} failed`, error);
    return fail("SERVER_ERROR", 500);
  }
}
