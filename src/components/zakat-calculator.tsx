"use client";

import {
  Coins,
  HandCoins,
  Landmark,
  PiggyBank,
  Receipt,
  Store,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { ArrowDot } from "./folder";
import { Field } from "./form";

type AmountKey = Exclude<
  keyof ZakatInput,
  "goldKarat" | "goldPrice" | "silverPrice" | "nisabBasis"
>;

/** Each line of the form: its icon, the tile colour, and grams or money. */
const rows: {
  key: AmountKey;
  icon: LucideIcon;
  tile: string;
  grams?: boolean;
}[] = [
  { key: "cashHome", icon: Wallet, tile: "bg-lime" },
  { key: "cashBank", icon: Landmark, tile: "bg-stone" },
  { key: "goldGrams", icon: Coins, tile: "bg-gold-soft", grams: true },
  { key: "silverGrams", icon: Coins, tile: "bg-stone", grams: true },
  { key: "investments", icon: TrendingUp, tile: "bg-lime" },
  { key: "otherSavings", icon: PiggyBank, tile: "bg-stone" },
  { key: "business", icon: Store, tile: "bg-gold-soft" },
  { key: "owedToYou", icon: HandCoins, tile: "bg-lime" },
];
const allKeys: AmountKey[] = [...rows.map((r) => r.key), "debts"];

const number = (text: string | undefined) => Math.max(0, Number(text) || 0);

/** A numbered heading: 1 what you own, 2 what you owe, 3 your Zakat. */
function StepTitle({
  n,
  children,
  light,
}: {
  n: number;
  children: ReactNode;
  light?: boolean;
}) {
  return (
    <h2 className="flex items-center gap-3 text-xl sm:text-2xl">
      <span
        className={`flex size-8 shrink-0 items-center justify-center text-base font-semibold ${light ? "bg-gold text-emerald-deep" : "bg-emerald-deep text-white"}`}
      >
        {n}
      </span>
      {children}
    </h2>
  );
}

/** A cream panel that opens and closes, with a plus that turns into a cross. */
function Fold({
  title,
  open,
  children,
}: {
  title: string;
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={open} className="group bg-canvas">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <span
          aria-hidden="true"
          className="bg-emerald-deep flex size-7 shrink-0 items-center justify-center text-white transition"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4 fill-none stroke-current transition group-open:rotate-45"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
      </summary>
      <div className="px-5 pb-5">{children}</div>
    </details>
  );
}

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
    ...Object.fromEntries(allKeys.map((k) => [k, number(values[k])])),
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

  /** One line: icon, label with an example under it, then the amount box. */
  const row = (
    key: AmountKey,
    Icon: LucideIcon,
    tile: string,
    grams = false,
  ) => (
    <li
      key={key}
      className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 py-4 sm:grid-cols-[auto_1fr_13rem]"
    >
      <span
        aria-hidden="true"
        className={`text-emerald-deep flex size-11 items-center justify-center ${tile}`}
      >
        <Icon className="size-5" strokeWidth={1.75} />
      </span>
      <span className="flex flex-col">
        <label htmlFor={key} className="font-medium">
          {t(`fields.${key}`)}
        </label>
        <span id={`${key}-hint`} className="text-sm text-black/55">
          {t(`hints.${key}`)}
        </span>
      </span>
      <div className="col-span-2 flex flex-col gap-2 sm:col-span-1">
        <div className="relative" dir="ltr">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-4 text-sm font-medium text-black/45"
          >
            {grams ? "g" : currency}
          </span>
          <input
            id={key}
            aria-describedby={`${key}-hint`}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            placeholder="0"
            value={values[key] ?? ""}
            onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            className={`input text-end text-lg font-medium tabular-nums ${grams ? "ps-10" : "ps-16"}`}
          />
        </div>
        {key === "goldGrams" && (
          <FormSelect
            id="goldKarat"
            name="goldKarat"
            aria-label={t("fields.goldKarat")}
            value={karat}
            onValueChange={setKarat}
            options={KARATS.map((k) => ({
              value: String(k),
              label: t("karat", { karat: k }),
            }))}
          />
        )}
      </div>
    </li>
  );

  const line = (label: string, cents: number, sign = "") => (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-white/70">{label}</dt>
      <dd className="font-medium tabular-nums" dir="ltr">
        {sign}
        {money(cents)}
      </dd>
    </div>
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
      <div className="flex flex-col gap-4">
        <form
          className="flex flex-col gap-10 bg-white p-6 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.35)] ring-1 ring-black/[0.06] sm:p-8"
          onSubmit={(e) => e.preventDefault()}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1">
              <StepTitle n={1}>{t("own")}</StepTitle>
              <p className="text-sm text-black/55 sm:ps-11">{t("ownHelp")}</p>
            </div>
            <div className="flex w-36 flex-col gap-1.5 text-sm font-medium">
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
          </div>
          <ul className="-mt-6 divide-y divide-black/[0.07]">
            {rows.map((r) => row(r.key, r.icon, r.tile, r.grams))}
          </ul>

          <div className="flex flex-col">
            <StepTitle n={2}>{t("owe")}</StepTitle>
            <ul className="mt-2">{row("debts", Receipt, "bg-red-100")}</ul>
          </div>
        </form>
        <Fold title={t("settings")} open={!live}>
          <div className="flex flex-col gap-4">
            {!live && (
              <p role="status" className="text-sm text-black/60">
                {t("prices.missing")}
              </p>
            )}
            <div className="grid grid-cols-2 gap-4">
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
              <div className="grid grid-cols-2 gap-2">
                {(["silver", "gold"] as const).map((key) => (
                  <label
                    key={key}
                    className="has-[:checked]:border-emerald-deep flex cursor-pointer items-start gap-3 border border-transparent bg-white/60 p-3 text-sm transition hover:bg-white has-[:checked]:bg-white"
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
              </div>
              <p className="text-xs text-black/55">{t("nisab.help")}</p>
            </fieldset>
          </div>
        </Fold>

        <Fold title={t("rules.heading")}>
          <ol className="flex flex-col gap-3 text-sm text-black/70">
            {(
              ["year", "personal", "jewellery", "debts", "scholar"] as const
            ).map((key, index) => (
              <li key={key} className="flex gap-3">
                <span
                  dir="ltr"
                  className="text-gold w-5 shrink-0 font-semibold tabular-nums"
                >
                  {String(index + 1).padStart(2, "0")}
                </span>
                {t(`rules.${key}`)}
              </li>
            ))}
          </ol>
        </Fold>
      </div>

      <div className="lg:sticky lg:top-28">
        <div ref={resultRef}>
          <aside className="bg-emerald-deep relative isolate flex flex-col gap-5 overflow-hidden p-7 text-white sm:p-8">
            {/* A soft gold glow behind the amount. */}
            <div
              aria-hidden="true"
              className="bg-gold/20 absolute -end-24 -top-24 -z-10 size-72 rounded-full blur-3xl"
            />
            <StepTitle n={3} light>
              {t("result")}
            </StepTitle>

            <dl className="flex flex-col gap-2 text-sm">
              {line(t("breakdown.own"), result.assetsCents)}
              {line(
                t("breakdown.debts"),
                Math.round(number(values.debts) * 100),
                "− ",
              )}
              <div className="border-t border-white/15" />
              {line(t("breakdown.net"), result.netCents)}
              {result.nisabCents > 0 &&
                line(t("breakdown.nisab"), result.nisabCents)}
            </dl>

            <div className="flex flex-col gap-2 border-t border-white/15 pt-5">
              <p className="text-sm text-white/70">{t("breakdown.rate")}</p>
              <p
                className="text-gold-soft text-5xl leading-none tabular-nums sm:text-6xl"
                aria-live="polite"
              >
                <AnimatedNumber value={result.dueCents} format={money} />
              </p>
              {currency !== "USD" && result.dueCents > 0 && (
                <p className="text-sm text-white/70">
                  {t("inUsd", { amount: formatUsd(dueUsd * 100, locale) })}
                </p>
              )}
            </div>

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
            {result.belowNisab && <p className="text-sm">{t("belowNisab")}</p>}
            {!priced && <p className="text-sm">{t("noNisab")}</p>}

            {dueUsd >= 1 && (
              <Link
                href={{
                  pathname: "/donate",
                  query: { amount: dueUsd.toFixed(2) },
                }}
                className="pop-in group bg-lime text-ink hover:bg-gold inline-flex items-center justify-between gap-4 py-1.5 ps-5 pe-1.5 font-medium transition"
              >
                {t("give")}
                <ArrowDot className="bg-emerald-deep text-white transition group-hover:scale-110" />
              </Link>
            )}
            <p className="text-xs text-white/60">{t("note")}</p>
          </aside>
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
            className="bg-emerald-deep hover:bg-emerald ms-auto px-5 py-3 text-sm font-medium text-white transition"
            onClick={showResult}
          >
            {t("seeResult")}
          </button>
        </BottomBar>
      )}
    </div>
  );
}
