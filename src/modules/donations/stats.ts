import { cacheLife } from "next/cache";
import { db } from "@/lib/db";

/** How many different donors have a paid gift. */
export async function donorCount() {
  "use cache";
  cacheLife("minutes");
  const rows = await db().donation.groupBy({
    by: ["donorId"],
    where: { status: "PAID" },
  });
  return rows.length;
}
