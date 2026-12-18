"use server";

import { redirect } from "next/navigation";
import { addUser, audit, type AddUserState } from "@/modules/admin";

/** Creates the account and emails the invite. Needs users.manage. */
export async function addUserAction(
  _prev: AddUserState,
  form: FormData,
): Promise<AddUserState> {
  const result = await addUser(form);
  if (!result.ok) return result.state;
  await audit("user.add", result.id);
  redirect(`/admin/users/${result.id}?invited=1`);
}
