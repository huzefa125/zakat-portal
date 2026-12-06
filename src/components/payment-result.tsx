"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Link } from "@/i18n/navigation";
import { saveCheckout } from "@/lib/checkout-memory";

/** Shown when Stripe sends a donor back. The webhook is what confirms payment. */
export function PaymentResult() {
  const t = useTranslations("Donate");
  // The next gift, even of the same amount, is a new donation.
  useEffect(() => saveCheckout(null), []);

  return (
    <>
      <h1 className="text-4xl">{t("thankYou")}</h1>
      <p className="max-w-sm text-black/60">{t("thankYouBody")}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link href="/campaigns" className="btn-primary">
          {t("moreCampaigns")}
        </Link>
        <Link href="/" className="btn-secondary">
          {t("home")}
        </Link>
      </div>
    </>
  );
}
