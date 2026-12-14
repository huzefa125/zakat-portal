"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  addDocument,
  addPerson,
  detailsFromForm,
  orgCampaignFromForm,
  removeDocument,
  removePerson,
  saveDetails,
  saveOrgCampaign,
  startOrganization,
  submitApplication,
  uploadOrgCampaignPhoto,
  type DetailsErrors,
  type SaveOrgCampaignResult,
} from "@/modules/orgs";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");
const file = (form: FormData, key: string) => {
  const value = form.get(key);
  return value instanceof File ? value : new File([], "");
};

export type FormMessage = {
  ok: boolean;
  message?: string;
  errors?: DetailsErrors;
  at?: number;
} | null;

export async function startOrganizationAction(
  _: FormMessage,
  form: FormData,
): Promise<FormMessage> {
  const result = await startOrganization({
    name: text(form, "name"),
    country: text(form, "country"),
  });
  if (!result.ok) return { ok: false, message: result.message };
  refresh();
  return { ok: true };
}

export async function saveDetailsAction(
  _: FormMessage,
  form: FormData,
): Promise<FormMessage> {
  const result = await saveDetails(detailsFromForm(form));
  if (!result.ok)
    return {
      ok: false,
      message: result.message,
      errors: "errors" in result ? result.errors : undefined,
    };
  refresh();
  return { ok: true, at: Date.now() };
}

export async function addDocumentAction(
  _: FormMessage,
  form: FormData,
): Promise<FormMessage> {
  const error = await addDocument(text(form, "kind"), file(form, "file"));
  if (error) return { ok: false, message: error };
  refresh();
  return { ok: true, at: Date.now() };
}

export async function removeDocumentAction(form: FormData) {
  await removeDocument(text(form, "id"));
  refresh();
}

export async function addPersonAction(
  _: FormMessage,
  form: FormData,
): Promise<FormMessage> {
  const error = await addPerson(
    text(form, "name"),
    text(form, "role"),
    file(form, "file"),
  );
  if (error) return { ok: false, message: error };
  refresh();
  return { ok: true, at: Date.now() };
}

export async function removePersonAction(form: FormData) {
  await removePerson(text(form, "id"));
  refresh();
}

export async function submitApplicationAction(): Promise<FormMessage> {
  const error = await submitApplication();
  if (error) return { ok: false, message: error };
  redirect("/org?submitted=1");
}

export type CampaignFormState =
  (SaveOrgCampaignResult & { at?: number }) | null;

export async function saveCampaignAction(
  id: string | null,
  _: CampaignFormState,
  form: FormData,
): Promise<CampaignFormState> {
  const result = await saveOrgCampaign(id, orgCampaignFromForm(form));
  if (!result.ok) return result;
  redirect(`/org/campaigns?sent=1`);
}

/** Uploads a campaign photo; the form then keeps its URL. */
export async function uploadCampaignPhotoAction(form: FormData) {
  return uploadOrgCampaignPhoto(file(form, "photo"));
}
