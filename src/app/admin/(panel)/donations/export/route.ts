import type { NextRequest } from "next/server";
import { audit, parseDonationFilters, requireAdmin } from "@/modules/admin";
import { donationsWorkbook } from "@/modules/admin/donations-export";

/**
 * Downloads the donations matching the list's filters (same query string as
 * /admin/donations) as an Excel file.
 */
export async function GET(request: NextRequest) {
  await requireAdmin("donations.view");
  const filters = parseDonationFilters(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  const { buffer, count } = await donationsWorkbook(filters);
  await audit("donations.export", null, {
    rows: count,
    query: request.nextUrl.search,
  });
  const today = new Date().toISOString().slice(0, 10);
  return new Response(new Uint8Array(buffer as ArrayBuffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="donations-${today}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
