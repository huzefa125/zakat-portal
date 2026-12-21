import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ALL_PERMISSIONS,
  cleanPermissions,
  type Permission,
} from "./permissions";

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  /** Full access, including roles. Set only from the server. */
  superAdmin: boolean;
  /** "Super admin", or the role's name. */
  roleName: string;
  permissions: Permission[];
  /** The session this request is signed in with. */
  sessionId: string;
  /** An authenticator app is set up for this account. */
  twoFactorEnabled: boolean;
};

/**
 * Admins must sign in with an authenticator code as well as a password.
 * ADMIN_2FA_OPTIONAL=1 turns that off, for the end-to-end tests only.
 */
export const twoFactorRequired = () => process.env.ADMIN_2FA_OPTIONAL !== "1";

/** What a page or action needs: a permission, or "super" for super admins only. */
export type Need = Permission | "super";

export function can(admin: AdminUser | null, need: Need) {
  if (!admin) return false;
  if (admin.superAdmin) return true;
  return need !== "super" && admin.permissions.includes(need);
}

/**
 * True when the admin also belongs to this organization. Nobody approves
 * their own organization or puts its campaigns live.
 */
export async function isOwnOrganization(
  admin: AdminUser,
  organizationId: string | null | undefined,
) {
  if (!organizationId) return false;
  return (
    (await db().orgMember.count({
      where: { organizationId, userId: admin.id },
    })) > 0
  );
}

export const OWN_ORGANIZATION =
  "You belong to this organization, so another admin has to do this.";

/**
 * The signed-in admin, or null. Access is read from the database on every
 * request (not from the session cookie), so a changed role takes effect at
 * once. Cached per request, so a page can call it from several components.
 */
/** The signed-in session, read once per request. */
const currentSession = cache(async () => {
  // Read the headers before calling auth(): it marks this render as dynamic,
  // so `next build` never runs auth(), whose secrets exist only at runtime.
  const requestHeaders = await headers();
  // Not from the cookie cache: signing a device out must work at once.
  return auth().api.getSession({
    headers: requestHeaders,
    query: { disableCookieCache: true },
  });
});

export const currentAdmin = cache(async (): Promise<AdminUser | null> => {
  const session = await currentSession();
  if (!session) return null;
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      isSuperAdmin: true,
      twoFactorEnabled: true,
      role: { select: { name: true, permissions: true } },
    },
  });
  if (!user || (!user.isSuperAdmin && !user.role)) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    superAdmin: user.isSuperAdmin,
    roleName: user.isSuperAdmin ? "Super admin" : user.role!.name,
    permissions: user.isSuperAdmin
      ? ALL_PERMISSIONS
      : cleanPermissions(user.role!.permissions),
    sessionId: session.session.id,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  };
});

/**
 * Call at the top of every admin data read and action. Not signed in goes to
 * the admin login; signed in without admin access goes to the no-access page;
 * an admin without an authenticator app goes to set one up; and an admin
 * without what a page needs goes back to the dashboard.
 */
export async function requireAdmin(need?: Need): Promise<AdminUser> {
  if (!(await currentSession())) redirect("/admin/login");
  const admin = await currentAdmin();
  if (!admin) redirect("/admin/no-access");
  if (!admin.twoFactorEnabled && twoFactorRequired()) {
    redirect("/admin/two-factor");
  }
  if (need && !can(admin, need)) redirect("/admin");
  return admin;
}
