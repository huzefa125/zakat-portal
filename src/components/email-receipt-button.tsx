"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

type State = "idle" | "busy" | "sent" | "tooMany" | "failed";

/** Asks for another emailed copy of one receipt. */
export function EmailReceiptButton({ donationId }: { donationId: string }) {
  const t = useTranslations("MyDonations");
  const [state, setState] = useState<State>("idle");

  async function send() {
    setState("busy");
    try {
      const response = await fetch(
        `/api/donations/${encodeURIComponent(donationId)}/receipt-email`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        },
      );
      setState(
        response.ok ? "sent" : response.status === 429 ? "tooMany" : "failed",
      );
    } catch {
      setState("failed");
    }
  }

  if (state === "sent")
    return (
      <p role="status" className="text-forest self-center text-sm">
        {t("emailSent")}
      </p>
    );
  return (
    <span className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={send}
        disabled={state === "busy"}
        className="btn-secondary cursor-pointer px-4 py-2 text-sm"
      >
        {state === "busy" ? t("emailSending") : t("emailReceipt")}
      </button>
      {(state === "tooMany" || state === "failed") && (
        <span role="alert" className="text-sm text-red-600">
          {t(state === "tooMany" ? "emailTooMany" : "emailFailed")}
        </span>
      )}
    </span>
  );
}
