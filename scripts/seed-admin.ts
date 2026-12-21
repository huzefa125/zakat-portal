// Creates the main super admin login, or repairs it, on any database.
// Safe to run again: it never makes a second account.
//
//   SEED_ADMIN_PASSWORD='a long password' npm run admin:seed -- you@example.org
//
// SEED_ADMIN_EMAIL can be set instead of the argument, and SEED_ADMIN_NAME
// names a new account.
//
// - No account yet: creates it with SEED_ADMIN_PASSWORD (required then),
//   already verified and a super admin.
// - Verified account exists: makes it a super admin. The password changes
//   only if SEED_ADMIN_PASSWORD is set.
// - Unverified account exists: anyone can sign up with any email, so its
//   password and two-step sign-in may be a stranger's. SEED_ADMIN_PASSWORD is
//   required, and both are replaced before the account gets admin access.
// Setting a password signs the account out everywhere. Two-step sign-in is
// otherwise left alone: the admin panel asks for it at first login.
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { db } from "../src/lib/db";
import { linkVerifiedDonor } from "../src/modules/donors";

// Same minimum as sign-up (src/lib/auth.ts).
const MIN_PASSWORD = 10;

async function main() {
  // No default: whoever owns this email gets full access.
  const email = (process.argv[2] ?? process.env.SEED_ADMIN_EMAIL ?? "")
    .trim()
    .toLowerCase();
  if (!email.includes("@")) {
    console.error("Usage: npm run admin:seed -- <email>");
    process.exit(1);
  }
  const name = process.env.SEED_ADMIN_NAME?.trim() || "Admin";
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (password !== undefined && password.length < MIN_PASSWORD) {
    console.error(
      `SEED_ADMIN_PASSWORD must be at least ${MIN_PASSWORD} characters.`,
    );
    process.exit(1);
  }

  const existing = await db().user.findUnique({
    where: { email },
    select: {
      id: true,
      emailVerified: true,
      twoFactorEnabled: true,
      orgMember: { select: { id: true } },
      accounts: { where: { providerId: "credential" }, select: { id: true } },
    },
  });

  // An admin with an organization could approve it themselves.
  if (existing?.orgMember) {
    console.error(
      `${email} belongs to an organization, so it can't be an admin.`,
    );
    process.exit(1);
  }

  if (!existing && !password) {
    console.error(
      `No account for ${email} yet. Set SEED_ADMIN_PASSWORD to create it.`,
    );
    process.exit(1);
  }

  // Never promote an account someone else may have signed up for.
  const unclaimed = existing !== null && !existing.emailVerified;
  if (unclaimed && !password) {
    console.error(
      `${email} has an unverified account, which anyone could have made. ` +
        "Set SEED_ADMIN_PASSWORD to replace its password and take it over.",
    );
    process.exit(1);
  }

  const hash = password ? await hashPassword(password) : null;

  const user = await db().$transaction(async (tx) => {
    if (existing && hash) {
      await tx.session.deleteMany({ where: { userId: existing.id } });
    }
    if (unclaimed) {
      await tx.twoFactor.deleteMany({ where: { userId: existing.id } });
    }
    const user = existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: {
            emailVerified: true,
            isSuperAdmin: true,
            ...(unclaimed && { twoFactorEnabled: false }),
          },
        })
      : await tx.user.create({
          data: {
            id: randomUUID(),
            name,
            email,
            emailVerified: true,
            isSuperAdmin: true,
          },
        });

    if (hash) {
      const credential = existing?.accounts[0];
      if (credential) {
        await tx.account.update({
          where: { id: credential.id },
          data: { password: hash },
        });
      } else {
        await tx.account.create({
          data: {
            id: randomUUID(),
            userId: user.id,
            accountId: user.id,
            providerId: "credential",
            password: hash,
          },
        });
      }
    }
    return user;
  });

  // Attaches gifts made earlier as a guest with this email.
  await linkVerifiedDonor(user);

  console.log(
    existing
      ? `${email}: verified super admin${hash ? ", password changed" : ""}.`
      : `${email}: created as a verified super admin.`,
  );
  if (!existing?.twoFactorEnabled) {
    console.log("Two-step sign-in is set up at first admin login.");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => db().$disconnect());
