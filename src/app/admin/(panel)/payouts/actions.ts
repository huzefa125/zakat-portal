"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  approveFinal,
  approveFirst,
  recordTransfer,
  rejectPayout,
} from "@/modules/payouts";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

/** Back to the payout, with the error shown if the step was refused. */
function done(id: string, error: string | null) {
  refresh();
  redirect(
    error
      ? `/admin/payouts/${id}?error=${encodeURIComponent(error)}`
      : `/admin/payouts/${id}`,
  );
}

export async function decidePayoutAction(form: FormData) {
  const id = text(form, "id");
  const decision = text(form, "decision");
  const error =
    decision === "first"
      ? await approveFirst(id)
      : decision === "final"
        ? await approveFinal(id)
        : decision === "reject"
          ? await rejectPayout(id, text(form, "reason"))
          : "Unknown step.";
  done(id, error);
}

export async function recordTransferAction(form: FormData) {
  const id = text(form, "id");
  const proof = form.get("proof");
  const error = await recordTransfer(
    id,
    {
      reference: text(form, "reference"),
      sentAmount: text(form, "sentAmount"),
      sentCurrency: text(form, "sentCurrency"),
    },
    proof instanceof File ? proof : new File([], ""),
  );
  done(id, error);
}
