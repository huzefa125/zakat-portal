import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { AdminRole } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  /** The session this request is signed in with. */
  sessionId: string;
};

/**
 * The signed-in admin, or null. The role is read from the database on every
 * request (not from the session cookie), so removing it takes effect at once.
 * Cached per request, so a page can call it from several components.
 */
export const currentAdmin = cache(async (): Promise<AdminUser | null> => {
  // Read the headers before calling auth(): it marks this render as dynamic,
  // so `next build` never runs auth(), whose secrets exist only at runtime.
  const requestHeaders = await headers();
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, adminRole: true },
  });
  if (!user?.adminRole) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.adminRole,
    sessionId: session.session.id,
  };
});

/**
 * Call at the top of every admin data read and action. Not signed in goes to
 * the admin login; signed in without a role goes to the no-access page, and
 * an admin without the role a page needs goes back to the dashboard.
 */
export async function requireAdmin(
  allowed: readonly AdminRole[] = ["OWNER", "STAFF"],
): Promise<AdminUser> {
  const requestHeaders = await headers();
  const session = await auth().api.getSession({ headers: requestHeaders });
  if (!session) redirect("/admin/login");
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/no-access");
  if (!allowed.includes(admin.role)) redirect("/admin");
  return admin;
}
