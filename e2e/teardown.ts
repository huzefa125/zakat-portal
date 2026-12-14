import { Client } from "pg";
import { CLOUDINARY_URL, DATABASE_URL, SEEDED } from "./env";

/** Deletes the documents the tests uploaded to Cloudinary. */
export default async function teardown() {
  if (!CLOUDINARY_URL) return;
  process.env.CLOUDINARY_URL = CLOUDINARY_URL;
  const { deletePrivate } = await import("../src/lib/cloudinary");
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  const { rows } = await db.query<{ id: string }>(
    `select "fileId" as id from "OrgDocument"
     union all select "idFileId" from "OrgPerson"`,
  );
  // Seeded rows point at files that were never uploaded.
  const uploaded = rows.filter((r) => !r.id.startsWith(SEEDED));
  await db.end();
  for (const { id } of uploaded) await deletePrivate(id);
  if (uploaded.length) console.log(`Deleted ${uploaded.length} test uploads.`);
}
