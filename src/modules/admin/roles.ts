import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "./access";
import { cleanPermissions } from "./permissions";

// Roles, and who has which, are for super admins only: anyone else who could
// change them could give themselves more access.

export async function listRoles() {
  await requireAdmin("super");
  const [rows, superAdmins] = await Promise.all([
    db().role.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { users: true } } },
    }),
    db().user.count({ where: { isSuperAdmin: true } }),
  ]);
  const roles = rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    permissions: cleanPermissions(r.permissions),
    users: r._count.users,
  }));
  return { roles, superAdmins };
}

export async function getRole(id: string) {
  await requireAdmin("super");
  const role = await db().role.findUnique({
    where: { id },
    include: {
      users: {
        orderBy: { name: "asc" },
        select: { id: true, name: true, email: true },
      },
    },
  });
  if (!role) return null;
  return { ...role, permissions: cleanPermissions(role.permissions) };
}

export type RoleDetail = NonNullable<Awaited<ReturnType<typeof getRole>>>;

const roleInput = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Give the role a name.")
    .max(40, "Keep the name under 40 characters.")
    .refine(
      (v) => v.toLowerCase() !== "super admin",
      "That name is kept for super admins.",
    ),
  description: z.string().trim().max(200).default(""),
});

export type RoleResult =
  | { ok: true; id: string }
  | { ok: false; errors: { name?: string; description?: string } };

/** Creates (id null) or updates a role from the roles form. */
export async function saveRole(
  id: string | null,
  form: FormData,
): Promise<RoleResult> {
  await requireAdmin("super");
  const parsed = roleInput.safeParse({
    name: form.get("name") ?? "",
    description: form.get("description") ?? "",
  });
  if (!parsed.success) {
    const errors: { name?: string; description?: string } = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as "name" | "description";
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const permissions = cleanPermissions(form.getAll("permissions").map(String));
  const data = { ...parsed.data, permissions };
  try {
    const row = id
      ? await db().role.update({ where: { id }, data, select: { id: true } })
      : await db().role.create({ data, select: { id: true } });
    return { ok: true, id: row.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { ok: false, errors: { name: "Another role has this name." } };
    }
    throw error;
  }
}

/** Deletes a role nobody has. Returns an error message, or null. */
export async function deleteRole(id: string) {
  await requireAdmin("super");
  const users = await db().user.count({ where: { roleId: id } });
  if (users) return "Move everyone off this role before deleting it.";
  await db().role.delete({ where: { id } });
  return null;
}

/**
 * Gives a user a role, or takes their admin access away (roleId null).
 * Returns an error message, or null.
 */
export async function setUserRole(userId: string, roleId: string | null) {
  const admin = await requireAdmin("super");
  const user = await db().user.findUnique({
    where: { id: userId },
    select: {
      emailVerified: true,
      isSuperAdmin: true,
      orgMember: { select: { organizationId: true } },
    },
  });
  if (!user) return "User not found.";
  if (user.isSuperAdmin)
    return "Super admins are changed from the server, not here.";
  if (userId === admin.id) return "You can't change your own access.";
  if (roleId) {
    if (!user.emailVerified)
      return "This person has not verified their email yet.";
    if (user.orgMember)
      return "This login belongs to an organization, so it can't be an admin.";
    const role = await db().role.findUnique({ where: { id: roleId } });
    if (!role) return "That role no longer exists.";
  }
  await db().user.update({ where: { id: userId }, data: { roleId } });
  // Signed-in sessions keep working; access is read on every request.
  return null;
}

/** Role names for the user page's picker. */
export async function roleChoices() {
  await requireAdmin("super");
  return db().role.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
