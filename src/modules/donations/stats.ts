import { cacheLife } from "next/cache";
import { db } from "@/lib/db";

/** How many different donors have a paid gift. Counted in the database. */
export async function donorCount() {
  "use cache";
  cacheLife("minutes");
  const [row] = await db().$queryRaw<[{ count: bigint }]>`
    SELECT COUNT(DISTINCT "donorId") AS count
    FROM "Donation"
    WHERE status = 'PAID'
  `;
  return Number(row.count);
}
