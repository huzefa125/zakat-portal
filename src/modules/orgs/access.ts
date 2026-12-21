import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { OrgMemberRole } from "@/generated/prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export type OrgUser = {
  id: string;
  name: string;
  email: string;
  /** Null until the user has started an application. */
  organizationId: string | null;
  role: OrgMemberRole | null;
};

/**
 * The signed-in portal user, or null. Membership is read from the database
 * on every request, so removing someone takes effect at once.
 */
export const currentOrgUser = cache(async (): Promise<OrgUser | null> => {
  // Read the headers first: it marks the render dynamic, so `next build`
  // never runs auth(), whose secrets exist only at runtime.
  const requestHeaders = await headers();
  // Not from the cookie cache: signing a device out must work at once.
  const session = await auth().api.getSession({
    headers: requestHeaders,
    query: { disableCookieCache: true },
  });
  if (!session) return null;
  const user = await db().user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      orgMember: { select: { organizationId: true, role: true } },
    },
  });
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    organizationId: user.orgMember?.organizationId ?? null,
    role: user.orgMember?.role ?? null,
  };
});

/** Signed in (with or without an organization yet); otherwise to the login. */
export async function requireOrgUser() {
  const user = await currentOrgUser();
  if (!user) redirect("/org/login");
  return user;
}

/**
 * Signed in and part of an organization. Without one, to the start of the
 * application; without the needed role, to the overview.
 */
export async function requireOrgMember(
  roles: readonly OrgMemberRole[] = ["OWNER", "MEMBER"],
) {
  const user = await requireOrgUser();
  if (!user.organizationId || !user.role) redirect("/org/apply");
  if (!roles.includes(user.role)) redirect("/org");
  return user as OrgUser & { organizationId: string; role: OrgMemberRole };
}
