"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import {
  audit,
  deleteCampaignType,
  saveCampaignType,
  setCampaignTypeActive,
  type CampaignTypeErrors,
} from "@/modules/admin";
import { CAMPAIGNS_TAG } from "@/modules/campaigns";
import { CAMPAIGN_TYPES_TAG } from "@/modules/campaigns";

const firstError = (errors: CampaignTypeErrors) =>
  Object.values(errors)[0] ?? "Check the form and try again.";

const expire = () => {
  updateTag(CAMPAIGN_TYPES_TAG);
  updateTag(CAMPAIGNS_TAG);
};

export async function createCampaignTypeAction(form: FormData) {
  const result = await saveCampaignType(null, form);
  if (!result.ok)
    redirect(
      `/admin/campaign-types?error=${encodeURIComponent(firstError(result.errors))}`,
    );
  await audit("campaignType.create", result.id);
  expire();
  redirect(`/admin/campaign-types?added=1`);
}

export async function updateCampaignTypeAction(id: string, form: FormData) {
  const result = await saveCampaignType(id, form);
  if (result.ok) {
    await audit("campaignType.update", id);
    expire();
  }
  refresh();
  redirect(
    result.ok
      ? `/admin/campaign-types/${id}?saved=1`
      : `/admin/campaign-types/${id}?error=${encodeURIComponent(firstError(result.errors))}`,
  );
}

export async function setCampaignTypeActiveAction(
  id: string,
  isActive: boolean,
) {
  await setCampaignTypeActive(id, isActive);
  await audit(
    isActive ? "campaignType.activate" : "campaignType.deactivate",
    id,
  );
  expire();
  refresh();
  redirect(`/admin/campaign-types/${id}?saved=1`);
}

export async function deleteCampaignTypeAction(id: string) {
  const error = await deleteCampaignType(id);
  if (error)
    redirect(`/admin/campaign-types/${id}?error=${encodeURIComponent(error)}`);
  await audit("campaignType.delete", id);
  expire();
  redirect("/admin/campaign-types");
}
