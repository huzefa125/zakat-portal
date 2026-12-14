import { randomUUID } from "node:crypto";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { linkVerifiedDonor } from "@/modules/donors";
import { requireAdmin } from "./access";

/**
 * Accounts made by an admin. The person gets an email with a link to set
 * their own password; nobody else ever knows it. Opening that link proves
 * the address is theirs, so the account is created as verified.
 */

/** Marks the reset link as an invite, so the email reads as one. */
export const INVITE_MARK = "invite=1";

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter the person's name.")
    .max(100, "Keep the name under 100 characters."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("Enter a valid email address.")),
  roleId: z.string().default(""),
});

export type AddUserState = {
  errors?: Partial<Record<"name" | "email" | "roleId", string>>;
  message?: string;
  values?: { name: string; email: string; roleId: string };
} | null;

/** Admins set their password on the admin pages, donors on the site. */
async function sendInvite(email: string, admin: boolean) {
  const page = admin ? "/admin/reset-password" : "/reset-password";
  await auth().api.requestPasswordReset({
    body: { email, redirectTo: `${page}?${INVITE_MARK}` },
  });
}

/** Creates an account and emails the invite. Returns errors, or the new id. */
export async function addUser(
  form: FormData,
): Promise<{ ok: true; id: string } | { ok: false; state: AddUserState }> {
  const admin = await requireAdmin("users.manage");
  const values = {
    name: String(form.get("name") ?? ""),
    email: String(form.get("email") ?? ""),
    roleId: String(form.get("roleId") ?? ""),
  };
  const parsed = schema.safeParse(values);
  if (!parsed.success) {
    const errors: NonNullable<AddUserState>["errors"] = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as "name" | "email" | "roleId";
      errors[key] ??= issue.message;
    }
    return { ok: false, state: { errors, values } };
  }
  const { name, email, roleId } = parsed.data;

  // Only super admins hand out admin access.
  if (roleId) {
    if (!admin.superAdmin) {
      return {
        ok: false,
        state: {
          errors: { roleId: "Only a super admin can give admin access." },
          values,
        },
      };
    }
    const role = await db().role.findUnique({ where: { id: roleId } });
    if (!role) {
      return {
        ok: false,
        state: { errors: { roleId: "That role no longer exists." }, values },
      };
    }
  }
  if (await db().user.findUnique({ where: { email }, select: { id: true } })) {
    return {
      ok: false,
      state: {
        errors: { email: "An account with this email already exists." },
        values,
      },
    };
  }

  const user = await db().user.create({
    data: {
      id: randomUUID(),
      name,
      email,
      emailVerified: true,
      roleId: roleId || null,
    },
  });
  await linkVerifiedDonor(user);
  try {
    await sendInvite(email, Boolean(roleId));
  } catch (error) {
    console.error("Invite email failed", error);
  }
  return { ok: true, id: user.id };
}

/**
 * Sends the invite again, for an account that has no password yet (the
 * link in an invite works for one hour).
 */
export async function resendInvite(userId: string) {
  await requireAdmin("users.manage");
  const user = await db().user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      isSuperAdmin: true,
      roleId: true,
      accounts: { where: { providerId: "credential" }, select: { id: true } },
    },
  });
  if (!user) return "User not found.";
  if (user.accounts.length) return "This person has already set a password.";
  await sendInvite(user.email, user.isSuperAdmin || Boolean(user.roleId));
  return null;
}
