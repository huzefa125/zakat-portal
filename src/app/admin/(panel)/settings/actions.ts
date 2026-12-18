"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { SETTINGS_TAG } from "@/lib/settings";
import { saveFeeSettings } from "@/modules/admin";

export async function saveFeeSettingsAction(form: FormData) {
  const error = await saveFeeSettings(form);
  if (!error) updateTag(SETTINGS_TAG);
  refresh();
  redirect(
    error
      ? `/admin/settings?error=${encodeURIComponent(error)}`
      : "/admin/settings?saved=1",
  );
}
