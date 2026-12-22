"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/modules/admin";
import { CAMPAIGNS_TAG } from "@/modules/campaigns";
import {
  approveCampaign,
  approveOrganization,
  recheckDocument,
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
  const decision = text(form, "decision");
  let error: string | null = null;
  switch (decision) {
    case "approve":
      error = await approveOrganization(id, text(form, "seenAt"));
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
  if (!error && ["approve", "info", "reject", "suspend"].includes(decision)) {
    await audit(
      `organization.${decision as "approve" | "info" | "reject" | "suspend"}`,
      id,
      note ? { note } : undefined,
    );
  }
  done(id, error);
}

export async function recheckDocumentAction(form: FormData) {
  await recheckDocument(text(form, "documentId"));
  refresh();
}

export async function reviewCampaignAction(form: FormData) {
  const id = text(form, "id");
  const back = text(form, "back") || "/admin/organizations";
  const decision = text(form, "decision");
  const error =
    decision === "approve"
      ? await approveCampaign(id, text(form, "seenAt"))
      : decision === "reject"
        ? await rejectCampaign(id, text(form, "note"))
        : await requestCampaignChanges(id, text(form, "note"));
  if (!error) {
    const note = text(form, "note");
    await audit(
      decision === "approve"
        ? "campaign.approve"
        : decision === "reject"
          ? "campaign.reject"
          : "campaign.changes",
      id,
      note && decision !== "approve" ? { note } : undefined,
    );
  }
  updateTag(CAMPAIGNS_TAG);
  refresh();
  // A rejected request is gone, so go back to the list.
  if (!error && decision === "reject") redirect("/admin/campaigns");
  if (error)
    redirect(
      `${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`,
    );
}
