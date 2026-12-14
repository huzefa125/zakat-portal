"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { CAMPAIGNS_TAG } from "@/modules/campaigns";
import {
  approveCampaign,
  approveOrganization,
  rejectOrganization,
  rejectCampaign,
  requestCampaignChanges,
  requestOrganizationInfo,
  suspendOrganization,
} from "@/modules/orgs";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

/** Shows the outcome on the organization's page. */
function done(id: string, error: string | null) {
  refresh();
  if (error)
    redirect(
      `/admin/organizations/${id}?decisionError=${encodeURIComponent(error)}#decision`,
    );
}

export async function decideOrganizationAction(form: FormData) {
  const id = text(form, "id");
  const note = text(form, "note");
  let error: string | null = null;
  switch (text(form, "decision")) {
    case "approve":
      error = await approveOrganization(id);
      break;
    case "info":
      error = await requestOrganizationInfo(id, note);
      break;
    case "reject":
      error = await rejectOrganization(id, note);
      break;
    case "suspend":
      error = await suspendOrganization(id, note);
      updateTag(CAMPAIGNS_TAG);
      break;
  }
  done(id, error);
}

export async function reviewCampaignAction(form: FormData) {
  const id = text(form, "id");
  const back = text(form, "back") || "/admin/organizations";
  const decision = text(form, "decision");
  const error =
    decision === "approve"
      ? await approveCampaign(id)
      : decision === "reject"
        ? await rejectCampaign(id, text(form, "note"))
        : await requestCampaignChanges(id, text(form, "note"));
  updateTag(CAMPAIGNS_TAG);
  refresh();
  // A rejected request is gone, so go back to the list.
  if (!error && decision === "reject") redirect("/admin/campaigns");
  if (error)
    redirect(
      `${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`,
    );
}
