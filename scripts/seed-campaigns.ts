// Example campaigns with sample gifts, so the site has something to show.
//
//   npm run campaigns:seed                  # local database
//   npm run campaigns:seed -- --live        # a server's database
//   npm run campaigns:seed -- --remove      # takes away everything it added
//
// Adds 8 Zakat campaigns (one per category), 3 example organizations with
// 2 campaigns each, and paid sample gifts so each shows 10-80% raised.
// Safe to run again: everything is matched by a fixed slug, name or email,
// so nothing is added twice.
//
// Everything it adds can be told apart from real data:
// - organizations are named "Example: ..." and use @example.org emails;
// - sample donors use @seed.example.org emails;
// - campaign slugs are listed below.
// Sample gifts never went through Stripe: they are marked as receipted and
// with their fee recorded, so the worker neither emails nor looks them up.
import "dotenv/config";
import { db } from "../src/lib/db";
import { getSettings } from "../src/lib/settings";
import type { ZakatCategory } from "../src/modules/campaigns/categories";
import { feesFrom } from "../src/modules/donations/fees";
import { contentFor, type Content } from "./content/campaigns";

/** Our own Zakat campaigns: one for each of the eight categories. */
const SITE_CAMPAIGNS = [
  "ramadan-food-parcels-fund",
  "orphan-education-fund",
  "zakat-workers-fund",
  "new-muslims-fund",
  "bonded-labour-fund",
  "debt-relief-fund",
  "quran-classes-fund",
  "travellers-aid-fund",
];

const ORGANIZATIONS = [
  {
    name: "Example: Green Crescent Relief",
    country: "PK",
    email: "green-crescent@example.org",
    address: "Example address, Karachi",
    campaigns: [
      "clean-water-wells-green-crescent",
      "emergency-relief-green-crescent",
    ],
  },
  {
    name: "Example: Noor Children's Trust",
    country: "IN",
    email: "noor-trust@example.org",
    address: "Example address, Hyderabad",
    campaigns: ["school-kits-noor", "orphan-sponsorship-noor"],
  },
  {
    name: "Example: Amal Community Aid",
    country: "BD",
    email: "amal-aid@example.org",
    address: "Example address, Sylhet",
    campaigns: ["eye-camp-amal", "winter-roofs-amal"],
  },
];

const DONOR_DOMAIN = "seed.example.org";
const DONORS = [
  ["Aisha Rahman", "en"],
  ["Omar Siddiqui", "en"],
  ["Fatima Khan", "ur"],
  ["Yusuf Ali", "ar"],
  ["Maryam Hussain", "en"],
  ["Bilal Ahmed", "ur"],
  ["Zainab Malik", "en"],
  ["Ibrahim Qureshi", "ar"],
  ["Khadija Sheikh", "ur"],
  ["Hamza Chaudhry", "en"],
  ["Sana Mirza", "en"],
  ["Imran Patel", "ar"],
] as const;

/** Gift sizes in dollars, taken in turn. */
const GIFTS = [50, 100, 25, 250, 75, 500, 150, 1000, 40, 200];
/** How far along each campaign is, taken in turn. */
const RAISED = [0.62, 0.35, 0.18, 0.48, 0.27, 0.71, 0.12, 0.55, 0.4, 0.8];

const DAY = 24 * 60 * 60 * 1000;
const emailOf = (name: string) =>
  `${name.toLowerCase().replace(/\s+/g, ".")}@${DONOR_DOMAIN}`;
const allSlugs = () => [
  ...SITE_CAMPAIGNS,
  ...ORGANIZATIONS.flatMap((o) => o.campaigns),
];

function content(slug: string): Content {
  const found = contentFor(slug);
  if (!found) throw new Error(`No content for ${slug}`);
  return found;
}

/** Without --live, only a database the local site uses. */
function checkTarget(live: boolean) {
  const site = process.env.SITE_URL ?? "http://localhost:3000";
  const local = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(site);
  if (!local && !live) {
    console.error(
      `SITE_URL is ${site}, not a local site. Add --live to seed this database.\n` +
        "Donors there will see these campaigns and can pay into them.",
    );
    process.exit(1);
  }
  return site;
}

async function seed() {
  const settings = await getSettings();
  const rates = {
    percentBps: settings.feePercentBps,
    fixedCents: settings.feeFixedCents,
    platformBps: settings.platformFeeBps,
  };
  const types = new Map(
    (
      await db().campaignType.findMany({ select: { id: true, slug: true } })
    ).map((t) => [t.slug, t.id]),
  );

  const donors = [];
  for (const [name, language] of DONORS) {
    const email = emailOf(name);
    donors.push(
      await db().donor.upsert({
        where: { email },
        create: { email, name, language },
        update: { name, language },
      }),
    );
  }

  // [slug, organization id or null]
  const campaigns: [string, string | null][] = SITE_CAMPAIGNS.map((s) => [
    s,
    null,
  ]);
  for (const org of ORGANIZATIONS) {
    const data = {
      name: org.name,
      country: org.country,
      email: org.email,
      address: org.address,
      registrationNumber: "EXAMPLE-0000",
      phone: "+1 555 0100",
      status: "APPROVED" as const,
      submittedAt: new Date(),
      reviewedAt: new Date(),
      bankAccountName: org.name,
      bankName: "Example Bank",
      bankAccountLast4: "0000",
      bankCode: "EXAMPLE",
    };
    const existing = await db().organization.findFirst({
      where: { name: org.name },
      select: { id: true },
    });
    const saved = existing
      ? await db().organization.update({ where: { id: existing.id }, data })
      : await db().organization.create({ data });
    for (const slug of org.campaigns) campaigns.push([slug, saved.id]);
  }

  let gifts = 0;
  for (const [index, [slug, organizationId]] of campaigns.entries()) {
    const c = content(slug);
    // Types are for organizations' campaigns; ours keep none.
    const typeId =
      organizationId && c.type ? (types.get(c.type) ?? null) : null;
    const data = {
      title: c.title,
      description: c.story,
      imageId: c.image,
      goalCents: c.goalCents,
      category: c.category as ZakatCategory,
      typeId,
      organizationId,
      isActive: true,
      review: "APPROVED" as const,
    };
    const campaign = await db().campaign.upsert({
      where: { slug },
      create: { slug, ...data },
      update: data,
    });

    // Paid gifts until the campaign reaches its share of the goal.
    const target = c.goalCents * RAISED[index % RAISED.length];
    let raised = 0;
    for (let n = 0; raised < target; n++) {
      const donor = donors[(index * 5 + n) % donors.length];
      const amountCents = GIFTS[(index + n) % GIFTS.length] * 100;
      const fees = feesFrom(amountCents, rates);
      const paidAt = new Date(
        Date.now() - (((index * 7 + n * 11) % 60) + 1) * DAY,
      );
      const gift = {
        donorId: donor.id,
        campaignId: campaign.id,
        donorName: donor.name,
        amountCents,
        stripeFeeCents: fees.stripeFeeCents,
        platformFeeCents: fees.platformFeeCents,
        status: "PAID" as const,
        isGuest: true,
        language: donor.language,
        category: data.category,
        paidAt,
        createdAt: paidAt,
        receiptSentAt: paidAt,
        stripeFeeRecordedAt: paidAt,
      };
      const checkoutId = `seed-${slug}-${n}`;
      await db().donation.upsert({
        where: { checkoutId },
        create: { checkoutId, ...gift },
        update: gift,
      });
      raised += amountCents;
      gifts++;
    }
    console.log(
      `${organizationId ? "org " : "zakat"}  ${slug}  ${Math.round((raised / c.goalCents) * 100)}% raised`,
    );
  }
  console.log(
    `Seeded ${campaigns.length} campaigns, ${ORGANIZATIONS.length} organizations and ${gifts} sample gifts.`,
  );
}

async function remove() {
  const gifts = await db().donation.deleteMany({
    where: { donor: { email: { endsWith: `@${DONOR_DOMAIN}` } } },
  });
  const donors = await db().donor.deleteMany({
    where: { email: { endsWith: `@${DONOR_DOMAIN}` }, donations: { none: {} } },
  });
  // A campaign that real donors have given to is kept, and named here.
  const kept = await db().campaign.findMany({
    where: { slug: { in: allSlugs() }, donations: { some: {} } },
    select: { slug: true },
  });
  const campaigns = await db().campaign.deleteMany({
    where: { slug: { in: allSlugs() }, donations: { none: {} } },
  });
  const orgs = await db().organization.deleteMany({
    where: {
      name: { in: ORGANIZATIONS.map((o) => o.name) },
      campaigns: { none: {} },
    },
  });
  console.log(
    `Removed ${campaigns.count} campaigns, ${orgs.count} organizations, ` +
      `${gifts.count} sample gifts and ${donors.count} sample donors.`,
  );
  for (const { slug } of kept) {
    console.log(
      `Kept ${slug}: it has real gifts. Turn it off in the admin panel.`,
    );
  }
}

async function main() {
  const site = checkTarget(process.argv.includes("--live"));
  console.log(`Database for ${site}`);
  if (process.argv.includes("--remove")) await remove();
  else await seed();
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db().$disconnect());
