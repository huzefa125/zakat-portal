// Gives an existing, verified login access to the admin panel, or removes it.
//   npm run admin:grant -- person@example.org OWNER
//   npm run admin:grant -- person@example.org STAFF
//   npm run admin:grant -- person@example.org NONE
// The person must sign up and verify their email on the site first.
import "dotenv/config";
import { db } from "../src/lib/db";

const roles = ["OWNER", "STAFF", "NONE"] as const;
type Role = (typeof roles)[number];

async function main() {
  const [rawEmail, rawRole] = process.argv.slice(2);
  const email = rawEmail?.trim().toLowerCase();
  const role = rawRole?.toUpperCase() as Role | undefined;
  if (!email || !role || !roles.includes(role)) {
    console.error("Usage: npm run admin:grant -- <email> <OWNER|STAFF|NONE>");
    process.exit(1);
  }

  const user = await db().user.findUnique({ where: { email } });
  if (!user) {
    console.error(`No login for ${email}. Sign up on the site first.`);
    process.exit(1);
  }
  if (!user.emailVerified && role !== "NONE") {
    console.error(`${email} has not verified their email yet.`);
    process.exit(1);
  }

  await db().user.update({
    where: { id: user.id },
    data: { adminRole: role === "NONE" ? null : role },
  });
  console.log(
    role === "NONE"
      ? `${email} no longer has admin access.`
      : `${email} is now ${role}.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db().$disconnect());
