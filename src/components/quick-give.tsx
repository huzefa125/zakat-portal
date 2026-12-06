"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { presetAmounts } from "@/lib/amounts";
import { formatUsd } from "@/lib/money";

export function QuickGive() {
  const t = useTranslations("Home");
  const locale = useLocale();
  const [amount, setAmount] = useState("100");

  return (
    <div className="card text-ink flex flex-col gap-4">
      <h2 className="text-2xl font-bold">{t("quickTitle")}</h2>
      <div className="grid grid-cols-2 gap-3">
        {presetAmounts.map((value) => (
          <button
            key={value}
            type="button"
            className="chip"
            aria-pressed={amount === String(value)}
            onClick={() => setAmount(String(value))}
          >
            {formatUsd(value * 100, locale, { whole: true })}
          </button>
        ))}
      </div>
      <input
        className="input"
        type="number"
        min="1"
        step="0.01"
        dir="ltr"
        aria-label={t("otherAmount")}
        placeholder={t("otherAmount")}
        value={presetAmounts.includes(Number(amount)) ? "" : amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <Link
        href={{ pathname: "/donate", query: amount ? { amount } : {} }}
        className="btn-primary"
      >
        {t("donate")}
      </Link>
      <Link href="/calculator" className="text-center text-sm underline">
        {t("notSure")}
      </Link>
    </div>
  );
}
