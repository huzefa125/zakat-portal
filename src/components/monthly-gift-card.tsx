"use client";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { formatUsd } from "@/lib/money";

type Status = "ACTIVE" | "PAUSED" | "PAST_DUE" | "CANCELED" | "INCOMPLETE";

const errorKeys: Record<string, "tooMany" | "outOfRange"> = {
  TOO_MANY_REQUESTS: "tooMany",
  AMOUNT_OUT_OF_RANGE: "outOfRange",
};

/** One monthly gift on My Donations, with its controls. */
export function MonthlyGiftCard({
  id,
  amountCents,
  destination,
  status,
  nextDate,
  sinceDate,
}: {
  id: string;
  amountCents: number;
  destination: string;
  status: Status;
  /** Formatted on the server, in the page's calendar. */
  nextDate: string | null;
  sinceDate: string;
}) {
  const t = useTranslations("MyDonations.monthly");
  const problems = useTranslations("Errors");
  const locale = useLocale();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(String(amountCents / 100));
  const live = status !== "CANCELED";

  async function post(path: string, body: object) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(errorKeys[result.error] ?? "failed");
        setBusy(false);
        return null;
      }
      return result;
    } catch {
      setError("noReply");
      setBusy(false);
      return null;
    }
  }

  async function change(body: object) {
    const result = await post(`/api/recurring/${encodeURIComponent(id)}`, body);
    if (!result) return;
    setEditing(false);
    setBusy(false);
    router.refresh();
  }

  async function updateCard() {
    const result = await post(
      `/api/recurring/${encodeURIComponent(id)}/card`,
      {},
    );
    // Stripe's page. Stay busy while the browser leaves.
    if (result?.url) window.location.assign(result.url);
  }

  const small = "btn-secondary cursor-pointer px-4 py-2 text-sm";

  return (
    <li
      className={`flex flex-col gap-4 border border-black/[0.08] bg-white p-5 ${live ? "" : "opacity-70"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-display text-forest text-2xl">
            <bdi>
              {t("perMonth", { amount: formatUsd(amountCents, locale) })}
            </bdi>
          </p>
          <p className="font-medium">{destination}</p>
          <p className="text-sm text-black/60">
            {t("since", { date: sinceDate })}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1 text-end">
          <span
            className={`px-2.5 py-1 text-xs font-semibold ${
              status === "ACTIVE"
                ? "bg-lime/40 text-forest"
                : status === "PAST_DUE"
                  ? "bg-red-100 text-red-700"
                  : "bg-black/5 text-black/70"
            }`}
          >
            {t(`status.${status}`)}
          </span>
          {nextDate && status === "ACTIVE" && (
            <p className="text-sm text-black/60">
              {t("next", { date: nextDate })}
            </p>
          )}
        </div>
      </div>

      {status === "PAST_DUE" && (
        <p className="text-sm text-red-700">{t("pastDueNote")}</p>
      )}

      {live && editing && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void change({
              action: "amount",
              amountCents: Math.round(Number(amount) * 100),
            });
          }}
        >
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {t("newAmount")}
            <span className="relative" dir="ltr">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-black/40"
              >
                $
              </span>
              <input
                type="number"
                inputMode="decimal"
                name="amount"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input w-40 ps-7"
              />
            </span>
          </label>
          <button className="btn-primary px-4 py-2 text-sm" disabled={busy}>
            {busy ? t("working") : t("save")}
          </button>
          <button
            type="button"
            className={small}
            disabled={busy}
            onClick={() => setEditing(false)}
          >
            {t("back")}
          </button>
        </form>
      )}

      {live && !editing && (
        <div className="flex flex-wrap gap-2 border-t border-black/5 pt-3">
          <button
            type="button"
            className={small}
            disabled={busy}
            onClick={() => setEditing(true)}
          >
            {t("changeAmount")}
          </button>
          {status === "PAUSED" ? (
            <button
              type="button"
              className={small}
              disabled={busy}
              onClick={() => change({ action: "resume" })}
            >
              {t("resume")}
            </button>
          ) : (
            <button
              type="button"
              className={small}
              disabled={busy}
              onClick={() => change({ action: "pause" })}
            >
              {t("pause")}
            </button>
          )}
          <button
            type="button"
            className={small}
            disabled={busy}
            onClick={updateCard}
          >
            {t("updateCard")}
          </button>
          <button
            type="button"
            className="cursor-pointer px-4 py-2 text-sm text-red-700 underline-offset-4 hover:underline disabled:opacity-50"
            disabled={busy}
            onClick={() => {
              if (window.confirm(t("confirmStop"))) {
                void change({ action: "cancel" });
              }
            }}
          >
            {t("stop")}
          </button>
        </div>
      )}

      {busy && !editing && (
        <p role="status" className="text-sm text-black/60">
          {t("working")}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error === "noReply" ? problems("noReply") : t(error as "failed")}
        </p>
      )}
    </li>
  );
}
