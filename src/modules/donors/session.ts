import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export type DonorUser = { id: string; name: string; email: string };

/**
 * The signed-in donor, or null. Kept out of the module's index because
 * lib/auth imports that index.
 */
export async function currentDonor(
  requestHeaders?: Headers,
): Promise<DonorUser | null> {
  // Reading the headers first marks a page dynamic, so `next build` never
  // runs auth(), whose secrets exist only at runtime.
  const source = requestHeaders ?? (await headers());
  // Not from the cookie cache: signing a device out must work at once.
  const session = await auth().api.getSession({
    headers: source,
    query: { disableCookieCache: true },
  });
  if (!session?.user.emailVerified) return null;
  const { id, name, email } = session.user;
  return { id, name, email };
}
