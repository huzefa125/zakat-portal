"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { FormSelect } from "@/components/form-select";
import { Link } from "@/i18n/navigation";
import type { MarketPrices } from "@/lib/market-prices";
import { formatMoney, formatUsd } from "@/lib/money";
import {
  calculateZakat,
  KARATS,
  NISAB_GRAMS,
  type NisabBasis,
  type ZakatInput,
} from "@/lib/zakat";
import { AnimatedNumber } from "./animated-number";
import { BottomBar } from "./bottom-bar";
import { Folder } from "./folder";
import { Field } from "./form";

type AmountKey = Exclude<
  keyof ZakatInput,
  "goldKarat" | "goldPrice" | "silverPrice" | "nisabBasis"
>;

/** The form, section by section, in the order people usually count. */
const sections: { key: string; fields: AmountKey[] }[] = [
  { key: "cash", fields: ["cashHome", "cashBank"] },
  { key: "metals", fields: ["goldGrams", "silverGrams"] },
  { key: "investments", fields: ["investments", "otherSavings"] },
  { key: "business", fields: ["business", "owedToYou"] },
  { key: "debts", fields: ["debts"] },
];

const number = (text: string | undefined) => Math.max(0, Number(text) || 0);

export function ZakatCalculator({ prices }: { prices: MarketPrices }) {
  const t = useTranslations("Calculator");
  const format = useFormatter();
  const locale = useLocale();
  const [currency, setCurrency] = useState("USD");
  const [basis, setBasis] = useState<NisabBasis>("silver");
  const [karat, setKarat] = useState("24");
  const [values, setValues] = useState<Partial<Record<AmountKey, string>>>({});
  // Prices the visitor typed over today's prices, in the chosen currency.
  const [ownPrice, setOwnPrice] = useState<{ gold?: string; silver?: string }>(
    {},
  );
  // One section at a time, like a short interview.
  const [step, setStep] = useState(0);
  const last = sections.length - 1;
  const filled = (fields: AmountKey[]) =>
    fields.some((key) => number(values[key]) > 0);

  // On phones the result is below the form: a bar pinned to the bottom
  // shows the amount due until the result itself is on screen.
  const resultRef = useRef<HTMLDivElement>(null);
  const [resultInView, setResultInView] = useState(true);
  useEffect(() => {
    const box = resultRef.current;
    if (!box) return;
    const watch = new IntersectionObserver(([entry]) =>
      setResultInView(entry.isIntersecting),
    );
    watch.observe(box);
    return () => watch.disconnect();
  }, []);
  const showResult = () =>
    resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });

  const rate = prices.rates[currency] ?? 1;
  const livePrice = (usd: number | null) =>
    usd ? (usd * rate).toFixed(2) : "";
  const goldPrice = ownPrice.gold ?? livePrice(prices.goldUsdPerGram);
  const silverPrice = ownPrice.silver ?? livePrice(prices.silverUsdPerGram);

  const input = {
    ...Object.fromEntries(
      sections.flatMap((s) => s.fields).map((k) => [k, number(values[k])]),
    ),
    goldKarat: Number(karat),
    goldPrice: number(goldPrice),
    silverPrice: number(silverPrice),
    nisabBasis: basis,
  } as ZakatInput;
  const result = calculateZakat(input);
  const money = (cents: number) => formatMoney(cents, currency, locale);
  // Gifts are taken in US dollars.
  const dueUsd = Math.round(result.dueCents / rate) / 100;

  const live = prices.goldUsdPerGram !== null;
  const priced = input.goldPrice > 0 && input.silverPrice > 0;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1.4fr_1fr]">
      <form
        className="flex flex-col gap-8 rounded-none border border-black/[0.08] bg-white p-6 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.35)] sm:p-10"
        onSubmit={(e) => e.preventDefault()}
      >
        <div className="flex max-w-xs flex-col gap-1.5 text-sm font-medium">
          <label htmlFor="currency">{t("currency")}</label>
          <FormSelect
            id="currency"
            name="currency"
            value={currency}
            onValueChange={(code) => {
              setCurrency(code);
              setOwnPrice({});
            }}
            options={Object.keys(prices.rates).map((code) => ({
              value: code,
              label: code,
            }))}
          />
        </div>

        <nav aria-label={t("steps.label")} className="flex flex-col gap-3">
          <p className="text-sm font-medium text-black/60">
            {t("steps.of", { current: step + 1, total: sections.length })}
          </p>
          <div className="h-1.5 bg-black/[0.06]">
            <div
              className="bg-forest h-full transition-[width] duration-500 ease-out"
              style={{ width: `${((step + 1) / sections.length) * 100}%` }}
            />
          </div>
          <ol className="flex flex-wrap gap-2">
            {sections.map((section, index) => (
              <li key={section.key}>
                <button
                  type="button"
                  className="chip flex items-center gap-1.5 px-3 py-1.5 text-sm"
                  aria-pressed={index === step}
                  aria-current={index === step ? "step" : undefined}
                  onClick={() => setStep(index)}
                >
                  {filled(section.fields) && (
                    <svg
                      viewBox="0 0 24 24"
                      aria-label={t("steps.done")}
                      className="pop-in size-3.5 fill-none stroke-current"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  )}
                  {t(`sections.${section.key}`)}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {sections
          .filter((_, index) => index === step)
          .map((section) => (
            <fieldset key={section.key} className="pop-in flex flex-col gap-4">
              <legend className="mb-1 text-lg font-semibold">
                {t(`sections.${section.key}`)}
              </legend>
              <div className="grid gap-5 sm:grid-cols-2">
                {section.fields.map((key) => (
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
                    onChange={(e) =>
                      setValues({ ...values, [key]: e.target.value })
                    }
                  />
                ))}
                {section.key === "metals" && (
                  <>
                    <div className="flex flex-col gap-1.5 text-sm font-medium">
                      <label htmlFor="goldKarat">{t("fields.goldKarat")}</label>
                      <FormSelect
                        id="goldKarat"
                        name="goldKarat"
                        value={karat}
                        onValueChange={setKarat}
                        options={KARATS.map((k) => ({
                          value: String(k),
                          label: t("karat", { karat: k }),
                        }))}
                      />
                    </div>
                    <p className="self-end pb-3 text-sm text-black/60">
                      {t("metalsValue", {
                        amount: money(result.goldCents + result.silverCents),
                      })}
                    </p>
                  </>
                )}
              </div>
              {section.key === "debts" && (
                <p className="text-sm text-black/55">{t("debtsHelp")}</p>
              )}
            </fieldset>
          ))}

        <div className="flex flex-wrap gap-3">
          {step > 0 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setStep(step - 1)}
            >
              {t("steps.back")}
            </button>
          )}
          {step < last ? (
            <button
              type="button"
              className="btn-primary"
              onClick={() => setStep(step + 1)}
            >
              {t("steps.next")}
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={showResult}>
              {t("steps.result")}
            </button>
          )}
        </div>

        <section className="flex flex-col gap-3 border-t border-black/[0.08] pt-6">
          <h2 className="text-lg font-semibold">{t("rules.heading")}</h2>
          <ul className="flex list-disc flex-col gap-2 ps-5 text-sm text-black/70">
            {(
              ["year", "personal", "jewellery", "debts", "scholar"] as const
            ).map((key) => (
              <li key={key}>{t(`rules.${key}`)}</li>
            ))}
          </ul>
        </section>
      </form>

      <div className="flex flex-col gap-6 lg:sticky lg:top-28">
        <section className="flex flex-col gap-4 border border-black/[0.08] bg-white p-6">
          <h2 className="text-lg font-semibold">{t("prices.heading")}</h2>
          {!live && (
            <p role="status" className="text-sm text-black/60">
              {t("prices.missing")}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <Field
              label={t("prices.gold", { currency })}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              dir="ltr"
              value={goldPrice}
              onChange={(e) =>
                setOwnPrice({ ...ownPrice, gold: e.target.value })
              }
            />
            <Field
              label={t("prices.silver", { currency })}
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              dir="ltr"
              value={silverPrice}
              onChange={(e) =>
                setOwnPrice({ ...ownPrice, silver: e.target.value })
              }
            />
          </div>
          {live && prices.metalsAt && prices.metalsSource && (
            <p className="text-xs text-black/55">
              {t.rich("prices.source", {
                time: format.dateTime(new Date(prices.metalsAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                }),
                source: () => (
                  <a
                    href={prices.metalsSource!.url}
                    className="underline"
                    rel="noopener"
                    target="_blank"
                  >
                    {prices.metalsSource!.name}
                  </a>
                ),
                rates: (chunks) => (
                  <a
                    href="https://www.exchangerate-api.com"
                    className="underline"
                    rel="noopener"
                    target="_blank"
                  >
                    {chunks}
                  </a>
                ),
              })}{" "}
              {t("prices.edit")}
            </p>
          )}

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">
              {t("nisab.heading")}
            </legend>
            {(["silver", "gold"] as const).map((key) => (
              <label
                key={key}
                className="has-[:checked]:border-forest has-[:checked]:bg-brand-50 flex cursor-pointer items-start gap-3 border border-black/[0.1] p-3 text-sm"
              >
                <input
                  type="radio"
                  name="nisabBasis"
                  value={key}
                  checked={basis === key}
                  onChange={() => setBasis(key)}
                  className="accent-forest mt-1"
                />
                <span className="flex flex-col">
                  <span className="font-medium">
                    {t(`nisab.${key}`, {
                      grams: format.number(NISAB_GRAMS[key]),
                    })}
                  </span>
                  {priced && (
                    <span className="text-black/60">
                      {money(
                        Math.round(
                          NISAB_GRAMS[key] *
                            (key === "gold"
                              ? input.goldPrice
                              : input.silverPrice) *
                            100,
                        ),
                      )}
                    </span>
                  )}
                </span>
              </label>
            ))}
            <p className="text-xs text-black/55">{t("nisab.help")}</p>
          </fieldset>
        </section>

        <div ref={resultRef}>
          <Folder tone="var(--color-forest)">
            <aside className="flex flex-col gap-4 p-8 pt-4 text-white">
              <p className="text-white/70">
                {t("net", { amount: money(result.netCents) })}
              </p>
              {result.nisabCents > 0 && (
                <p className="text-white/70">
                  {t("nisabToday", { amount: money(result.nisabCents) })}
                </p>
              )}
              {priced && result.dueCents > 0 && (
                <p className="pop-in bg-lime text-forest inline-flex items-center gap-2 self-start px-3 py-1 text-sm font-semibold">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4 fill-none stroke-current"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  {t("aboveNisab")}
                </p>
              )}
              <p className="text-sm">{t("due")}</p>
              <p className="text-lime text-5xl tabular-nums" aria-live="polite">
                <AnimatedNumber value={result.dueCents} format={money} />
              </p>
              {currency !== "USD" && result.dueCents > 0 && (
                <p className="text-white/70">
                  {t("inUsd", { amount: formatUsd(dueUsd * 100, locale) })}
                </p>
              )}
              {result.belowNisab && <p>{t("belowNisab")}</p>}
              {!priced && <p className="text-sm">{t("noNisab")}</p>}
              {dueUsd >= 1 && (
                <Link
                  href={{
                    pathname: "/donate",
                    query: { amount: dueUsd.toFixed(2) },
                  }}
                  className="pop-in btn-light"
                >
                  {t("give")}
                </Link>
              )}
              <p className="text-xs text-white/60">{t("note")}</p>
            </aside>
          </Folder>
        </div>
      </div>

      {result.netCents > 0 && !resultInView && (
        <BottomBar hideFrom="lg">
          <div className="flex flex-col">
            <span className="text-xs text-black/60">{t("due")}</span>
            <span className="text-forest text-2xl font-semibold tabular-nums">
              <AnimatedNumber value={result.dueCents} format={money} />
            </span>
          </div>
          <button
            type="button"
            className="btn-primary ms-auto px-5 py-3"
            onClick={showResult}
          >
            {t("steps.result")}
          </button>
        </BottomBar>
      )}
    </div>
  );
}
