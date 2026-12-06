"use client";

import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { saveCheckout } from "@/lib/checkout-memory";

/** Shown when Stripe sends a donor back. The webhook is what confirms payment. */
export function PaymentResult() {
  const t = useTranslations("Donate");
  // The next gift, even of the same amount, is a new donation.
  useEffect(() => saveCheckout(null), []);

  return (
    <>
      <h1 className="text-3xl font-semibold">{t("thankYou")}</h1>
      <p>{t("thankYouBody")}</p>
    </>
  );
}
