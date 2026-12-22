// Makes an existing, verified login a super admin, or removes all its admin
// access. Other admin roles are given in the admin panel (Users > a person).
//   npm run admin:grant -- person@example.org SUPER
//   npm run admin:grant -- person@example.org NONE
// The person must sign up and verify their email on the site first.
import "dotenv/config";
import { db } from "../src/lib/db";

// OWNER is the old name for SUPER, kept so older notes still work.
const choices = ["SUPER", "OWNER", "NONE"] as const;
type Choice = (typeof choices)[number];

async function main() {
  const [rawEmail, rawChoice] = process.argv.slice(2);
  const email = rawEmail?.trim().toLowerCase();
  const choice = rawChoice?.toUpperCase() as Choice | undefined;
  if (!email || !choice || !choices.includes(choice)) {
    console.error("Usage: npm run admin:grant -- <email> <SUPER|NONE>");
    process.exit(1);
  }

  const user = await db().user.findUnique({
    where: { email },
    include: { orgMember: { select: { id: true } } },
  });
  if (!user) {
    console.error(`No login for ${email}. Sign up on the site first.`);
    process.exit(1);
  }
  const grant = choice !== "NONE";
  if (grant && !user.emailVerified) {
    console.error(`${email} has not verified their email yet.`);
    process.exit(1);
  }

  // An admin with an organization could approve it themselves.
  if (grant && user.orgMember) {
    console.error(
      `${email} belongs to an organization, so it can't be an admin.`,
    );
    process.exit(1);
  }

  await db().user.update({
    where: { id: user.id },
    data: grant
      ? { isSuperAdmin: true }
      : { isSuperAdmin: false, roleId: null },
  });
  console.log(
    grant
      ? `${email} is now a super admin.`
      : `${email} no longer has admin access.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db().$disconnect());
