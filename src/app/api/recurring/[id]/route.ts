import { fail } from "@/lib/pdf-response";
import { allow } from "@/lib/rate-limit";
import {
  changeRecurring,
  recurringActionSchema,
  RecurringRejected,
  stripeRecurringGateway,
} from "@/modules/donations";
import { currentDonor } from "@/modules/donors/session";

/** Changes the amount of, pauses, resumes or cancels a monthly gift. */
export async function POST(
  request: Request,
  { params }: RouteContext<"/api/recurring/[id]">,
) {
  // A cross-site form cannot send JSON without a CORS preflight.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return fail("INVALID_REQUEST", 400);
  }
  const donor = await currentDonor(request.headers);
  if (!donor) return fail("LOGIN_REQUIRED", 401);
  if (!(await allow("recurring", donor.id))) {
    return fail("TOO_MANY_REQUESTS", 429);
  }
  const parsed = recurringActionSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return fail("INVALID_REQUEST", 400);

  const { id } = await params;
  try {
    const gift = await changeRecurring(
      donor.id,
      id,
      parsed.data,
      stripeRecurringGateway,
    );
    return Response.json({ status: gift?.status ?? null });
  } catch (error) {
    if (error instanceof RecurringRejected) {
      return fail(error.code, error.code === "NOT_FOUND" ? 404 : 400);
    }
    console.error(`Monthly gift ${id} change failed`, error);
    return fail("SERVER_ERROR", 500);
  }
}
