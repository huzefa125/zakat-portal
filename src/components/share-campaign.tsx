"use client";

import { Check, Link2, Mail, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

/** Copy link, WhatsApp and email buttons for a campaign page. */
export function ShareCampaign({ title, url }: { title: string; url: string }) {
  const t = useTranslations("CampaignPage");
  const [copied, setCopied] = useState(false);

  const button =
    "flex items-center gap-2 border border-black/[0.1] bg-white px-4 py-2 text-sm font-medium transition hover:border-forest hover:text-forest";
  const text = encodeURIComponent(`${title} ${url}`);
  return (
    <div className="flex flex-col gap-3">
      <h2 className="kicker">{t("share")}</h2>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
            } catch {
              // Copying is blocked here: show the link to copy by hand.
              window.prompt(t("copy"), url);
              return;
            }
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? (
            <Check className="size-4" aria-hidden />
          ) : (
            <Link2 className="size-4" aria-hidden />
          )}
          <span aria-live="polite">{copied ? t("copied") : t("copy")}</span>
        </button>
        <a
          className={button}
          href={`https://wa.me/?text=${text}`}
          target="_blank"
          rel="noopener"
        >
          <MessageCircle className="size-4" aria-hidden /> WhatsApp
        </a>
        <a
          className={button}
          href={`mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url)}`}
        >
          <Mail className="size-4" aria-hidden /> Email
        </a>
      </div>
    </div>
  );
}
