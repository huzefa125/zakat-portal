"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { SETTINGS_TAG } from "@/lib/settings";
import { audit, saveFeeSettings } from "@/modules/admin";

export async function saveFeeSettingsAction(form: FormData) {
  const result = await saveFeeSettings(form);
  if ("error" in result) {
    redirect(`/admin/settings?error=${encodeURIComponent(result.error)}`);
  }
  if (Object.keys(result.changes).length) {
    updateTag(SETTINGS_TAG);
    await audit("settings.fees", null, result.changes);
  }
  refresh();
  redirect("/admin/settings?saved=1");
}
