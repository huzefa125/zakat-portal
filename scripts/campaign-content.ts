/**
 * Gives every campaign proper text in English, Urdu and Arabic, with a zakat
 * category, campaign type, photo and goal. Campaigns are matched by the theme
 * of their web address (slug), which never changes, so links keep working.
 *
 *   npx tsx scripts/campaign-content.ts          # shows what would change
 *   npx tsx scripts/campaign-content.ts --write  # saves it
 *
 * Uses DATABASE_URL. Safe to run more than once.
 */
import "dotenv/config";
import { Client } from "pg";
import { library } from "./content/campaigns";

async function main() {
  const write = process.argv.includes("--write");
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const types = new Map(
    (
      await db.query<{ id: string; slug: string }>(
        `select id, slug from "CampaignType"`,
      )
    ).rows.map((r) => [r.slug, r.id]),
  );
  const campaigns = (
    await db.query<{ id: string; slug: string; organizationId: string | null }>(
      `select id, slug, "organizationId" from "Campaign" order by "createdAt"`,
    )
  ).rows;

  const seen = new Map<RegExp, number>();
  let changed = 0;
  for (const c of campaigns) {
    const entry = library.find((e) => e.match.test(c.slug));
    if (!entry) {
      console.log(`no content for ${c.slug}: left as it is`);
      continue;
    }
    const n = seen.get(entry.match) ?? 0;
    seen.set(entry.match, n + 1);
    const content = entry.content(n);
    // Types are for organizations' campaigns; ours keep none.
    const typeId =
      c.organizationId && content.type
        ? (types.get(content.type) ?? null)
        : null;
    console.log(`${c.slug}  ->  ${content.title.en}`);
    if (!write) continue;
    await db.query(
      `update "Campaign" set title = $2, description = $3, category = $4,
         "typeId" = $5, "imageId" = $6, "goalCents" = $7, "updatedAt" = now()
       where id = $1`,
      [
        c.id,
        JSON.stringify(content.title),
        JSON.stringify(content.story),
        content.category,
        typeId,
        content.image,
        content.goalCents,
      ],
    );
    changed++;
  }
  await db.end();
  console.log(
    write
      ? `Updated ${changed} campaigns.`
      : "Nothing saved. Add --write to save.",
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
