import type { NextRequest } from "next/server";
import { allow } from "@/lib/rate-limit";
import { toLocale } from "@/lib/translate";
import { annualStatement, toCalendar } from "@/modules/donations";
import { currentDonor } from "@/modules/donors/session";
import { fail, pdfResponse } from "@/lib/pdf-response";

/**
 * Downloads the signed-in donor's giving statement for one year:
 * ?calendar=gregorian|hijri&year=2026&lang=en|ur|ar
 */
export async function GET(request: NextRequest) {
  const donor = await currentDonor(request.headers);
  if (!donor) return fail("LOGIN_REQUIRED", 401);

  const query = request.nextUrl.searchParams;
  const year = Number(query.get("year"));
  if (!Number.isInteger(year) || year < 1300 || year > 3000) {
    return fail("INVALID_REQUEST", 400);
  }
  if (!(await allow("receiptPdf", donor.id))) {
    return fail("TOO_MANY_REQUESTS", 429);
  }

  try {
    const statement = await annualStatement(
      donor,
      toCalendar(query.get("calendar")),
      year,
      toLocale(query.get("lang") ?? request.cookies.get("NEXT_LOCALE")?.value),
    );
    return pdfResponse(statement.pdf, statement.filename);
  } catch (error) {
    console.error("Statement download failed", error);
    return fail("SERVER_ERROR", 500);
  }
}
