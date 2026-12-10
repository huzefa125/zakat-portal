"use server";

import { refresh } from "next/cache";
import { revokeAllUserSessions, revokeUserSession } from "@/modules/admin";

/** Signs one of the user's devices out. Owners only (checked in the module). */
export async function signOutDevice(userId: string, sessionId: string) {
  await revokeUserSession(userId, sessionId);
  refresh();
}

/** Signs the user out on every device. */
export async function signOutEverywhere(userId: string) {
  await revokeAllUserSessions(userId);
  refresh();
}
