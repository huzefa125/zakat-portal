"use client";

import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type CSSProperties } from "react";
import { Link } from "@/i18n/navigation";

/**
 * Below the thank-you steps: an offer to give monthly (not to people who
 * just started a monthly gift) and a button to tell others.
 */
export function ThankYouExtras() {
  const t = useTranslations("Donate");
  const monthly = useSearchParams().get("monthly") === "1";
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.origin;
    if (navigator.share) {
      // Closing the share sheet rejects; nothing to do then.
      await navigator
        .share({ title: document.title, text: t("share.text"), url })
        .catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // No clipboard access: leave the button as it was.
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      {!monthly && (
        <Link
          href={{ pathname: "/donate", query: { monthly: "1" } }}
          className="pop-in group bg-brand-50 border-forest/20 hover:border-forest flex items-center gap-4 border p-4 transition-colors"
          style={{ "--delay": "900ms" } as CSSProperties}
        >
          <span className="bg-forest text-lime flex size-10 shrink-0 items-center justify-center rounded-full">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="size-5 fill-none stroke-current"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17 2l4 4-4 4" />
              <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
              <path d="M7 22l-4-4 4-4" />
              <path d="M21 13v1a4 4 0 0 1-4 4H3" />
            </svg>
          </span>
          <span className="flex flex-1 flex-col">
            <span className="font-medium">{t("monthlyPrompt.title")}</span>
            <span className="text-sm text-black/60">
              {t("monthlyPrompt.text")}
            </span>
          </span>
          <span
            aria-hidden="true"
            className="text-forest text-xl transition-transform group-hover:translate-x-1 rtl:-scale-x-100 rtl:group-hover:-translate-x-1"
          >
            →
          </span>
        </Link>
      )}
      <button
        type="button"
        onClick={share}
        className="pop-in text-forest flex cursor-pointer items-center gap-2 self-start text-sm font-semibold underline-offset-4 hover:underline"
        style={{ "--delay": "1050ms" } as CSSProperties}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-4 fill-none stroke-current"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
        </svg>
        <span role="status">
          {copied ? t("share.copied") : t("share.button")}
        </span>
      </button>
    </div>
  );
}
