"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { formatUsd } from "@/lib/money";
import { calculateZakat, type ZakatInput } from "@/lib/zakat";
import { Field } from "./form";

const fields: (keyof ZakatInput)[] = [
  "cash",
  "metals",
  "investments",
  "business",
  "owedToYou",
  "debts",
  "nisab",
];

export function ZakatCalculator() {
  const t = useTranslations("Calculator");
  const locale = useLocale();
  const [values, setValues] = useState<
    Partial<Record<keyof ZakatInput, string>>
  >({});
  const input = Object.fromEntries(
    fields.map((key) => [key, Math.max(0, Number(values[key]) || 0)]),
  ) as ZakatInput;
  const { netCents, belowNisab, dueCents } = calculateZakat(input);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
      <form
        className="card grid gap-5 sm:grid-cols-2"
        onSubmit={(e) => e.preventDefault()}
      >
        {fields.map((key) => (
          <Field
            key={key}
            label={t(`fields.${key}`)}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            dir="ltr"
            placeholder="0"
            value={values[key] ?? ""}
            onChange={(e) => setValues({ ...values, [key]: e.target.value })}
          />
        ))}
      </form>
      <aside className="bg-ink flex flex-col gap-4 rounded-3xl rounded-ss-md p-8 text-white lg:sticky lg:top-24">
        <p className="text-white/70">
          {t("net", { amount: formatUsd(netCents, locale) })}
        </p>
        <p className="text-sm">{t("due")}</p>
        <p className="text-white text-4xl font-bold" aria-live="polite">
          {formatUsd(dueCents, locale)}
        </p>
        {belowNisab && <p>{t("belowNisab")}</p>}
        {dueCents >= 100 && (
          <Link
            href={{
              pathname: "/donate",
              query: { amount: (dueCents / 100).toFixed(2) },
            }}
            className="btn-light"
          >
            {t("give")}
          </Link>
        )}
        <p className="text-xs text-white/60">{t("note")}</p>
      </aside>
    </div>
  );
}
