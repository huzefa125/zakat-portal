"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  audit,
  resendInvite,
  revokeAllUserSessions,
  revokeUserSession,
  setUserRole,
} from "@/modules/admin";

/** Signs one of the user's devices out. Needs users.manage (checked in the module). */
export async function signOutDevice(userId: string, sessionId: string) {
  if (await revokeUserSession(userId, sessionId))
    await audit("user.signOutDevice", userId);
  refresh();
}

/** Signs the user out on every device. */
export async function signOutEverywhere(userId: string) {
  if (await revokeAllUserSessions(userId))
    await audit("user.signOutAll", userId);
  refresh();
}

/** Gives the user a role, or takes admin access away. Super admins only. */
export async function setRoleAction(userId: string, form: FormData) {
  const roleId = String(form.get("roleId") ?? "") || null;
  const error = await setUserRole(userId, roleId);
  if (!error) await audit("user.role", userId, { roleId });
  refresh();
  if (error)
    redirect(`/admin/users/${userId}?error=${encodeURIComponent(error)}`);
}

/** Emails the set-your-password link again. */
export async function resendInviteAction(userId: string) {
  const error = await resendInvite(userId);
  if (!error) await audit("user.invite", userId);
  redirect(
    error
      ? `/admin/users/${userId}?error=${encodeURIComponent(error)}`
      : `/admin/users/${userId}?invited=1`,
  );
}
