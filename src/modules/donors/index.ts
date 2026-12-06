// Public interface of the donors module.
import { db } from "@/lib/db";

/**
 * Attaches a donor record (and so any past guest gifts) to an account.
 * Call only after the account's email address has been verified.
 */
export async function linkVerifiedDonor(user: {
  id: string;
  email: string;
  name: string;
}) {
  const email = user.email.trim().toLowerCase();
  return db().donor.upsert({
    where: { email },
    create: {
      email,
      name: user.name,
      userId: user.id,
      emailVerifiedAt: new Date(),
    },
    update: { userId: user.id, emailVerifiedAt: new Date() },
  });
}
