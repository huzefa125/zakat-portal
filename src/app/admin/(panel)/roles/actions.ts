"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { deleteRole, saveRole } from "@/modules/admin";

const firstError = (errors: { name?: string; description?: string }) =>
  errors.name ?? errors.description ?? "Check the form and try again.";

/** Creates a role, then opens it. Super admins only (checked in the module). */
export async function createRoleAction(form: FormData) {
  const result = await saveRole(null, form);
  if (!result.ok)
    redirect(
      `/admin/roles?error=${encodeURIComponent(firstError(result.errors))}`,
    );
  redirect(`/admin/roles/${result.id}?saved=1`);
}

export async function updateRoleAction(id: string, form: FormData) {
  const result = await saveRole(id, form);
  refresh();
  redirect(
    result.ok
      ? `/admin/roles/${id}?saved=1`
      : `/admin/roles/${id}?error=${encodeURIComponent(firstError(result.errors))}`,
  );
}

export async function deleteRoleAction(id: string) {
  const error = await deleteRole(id);
  if (error) redirect(`/admin/roles/${id}?error=${encodeURIComponent(error)}`);
  redirect("/admin/roles");
}
