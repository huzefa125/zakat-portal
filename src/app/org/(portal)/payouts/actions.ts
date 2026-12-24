"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { cancelPayout, requestPayout } from "@/modules/payouts";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

function done(error: string | null, ok: string) {
  refresh();
  redirect(
    error
      ? `/org/payouts?error=${encodeURIComponent(error)}`
      : `/org/payouts?done=${ok}`,
  );
}

export async function requestPayoutAction(form: FormData) {
  const error = await requestPayout({
    fund: text(form, "fund"),
    amount: text(form, "amount"),
    purpose: text(form, "purpose"),
  });
  done(error, "requested");
}

export async function cancelPayoutAction(form: FormData) {
  done(await cancelPayout(text(form, "id")), "canceled");
}
