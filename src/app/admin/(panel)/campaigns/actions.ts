"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  campaignFromForm,
  deleteCampaign,
  saveCampaign,
  setCampaignActive,
  uploadCampaignPhoto,
  type SaveCampaignResult,
} from "@/modules/admin";
import { CAMPAIGNS_TAG } from "@/modules/campaigns";

export type CampaignFormState =
  (SaveCampaignResult & { savedAt?: number }) | null;

/** Saves the form. A new campaign then opens on its own edit page. */
export async function saveCampaignAction(
  id: string | null,
  _previous: CampaignFormState,
  form: FormData,
): Promise<CampaignFormState> {
  const result = await saveCampaign(id, campaignFromForm(form));
  if (!result.ok) return result;
  updateTag(CAMPAIGNS_TAG);
  if (!id) redirect(`/admin/campaigns/${result.id}?created=1`);
  return { ...result, savedAt: Date.now() };
}

export async function setActiveAction(id: string, isActive: boolean) {
  await setCampaignActive(id, isActive);
  updateTag(CAMPAIGNS_TAG);
}

export async function deleteCampaignAction(id: string) {
  const result = await deleteCampaign(id);
  if (!result.ok) return result.message;
  updateTag(CAMPAIGNS_TAG);
  redirect("/admin/campaigns");
}

/** Uploads a campaign photo; the form then keeps its URL. */
export async function uploadCampaignPhotoAction(form: FormData) {
  const photo = form.get("photo");
  return uploadCampaignPhoto(photo instanceof File ? photo : new File([], ""));
}
