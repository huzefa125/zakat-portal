"use client";

import { FormSelect } from "@/components/form-select";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { presetAmounts } from "@/lib/amounts";
import { authClient } from "@/lib/auth-client";
import { loadCheckout, saveCheckout } from "@/lib/checkout-memory";
import { formatUsd } from "@/lib/money";
import {
  categoryFromSlug,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";
import { feesFrom, grossUp, type FeeRates } from "@/modules/donations/fees";
import {
  giftCents,
  giftTypeFromSlug,
  giftTypeSlug,
  MAX_GIFT_QUANTITY,
  unitCents,
  type GiftPrices,
  type GiftType,
} from "@/modules/donations/gift-types";
import { AnimatedNumber } from "./animated-number";
import { BottomBar } from "./bottom-bar";
import { buttonClass, Field } from "./form";
import { LegalNotice } from "./legal-notice";
import { Turnstile } from "./turnstile";

/** The choices above the amount. Kaffarah then asks: fast or oath? */
const KINDS = ["GENERAL", "FITR", "FIDYA", "KAFFARAH"] as const;
type Kind = (typeof KINDS)[number];
type Kaffarah = "KAFFARAH_FAST" | "KAFFARAH_OATH";

const kindOf = (type: GiftType | null): Kind =>
  !type ? "GENERAL" : type.startsWith("KAFFARAH") ? "KAFFARAH" : (type as Kind);

const messageKeys: Record<string, string> = {
  PRICE_CHANGED: "priceChanged",
  TOO_MANY_REQUESTS: "tooMany",
  PAYMENTS_NOT_CONFIGURED: "unavailable",
};

export function DonateForm({
  campaignSlug,
  fee,
  limits,
  prices,
}: {
  campaignSlug?: string;
  fee: FeeRates;
  /** The smallest and largest gift taken. */
  limits: { minCents: number; maxCents: number };
  /** Shown only on the general donate page: Fitr, Fidya and Kaffarah. */
  prices?: GiftPrices;
}) {
  const t = useTranslations("Donate");
  const problems = useTranslations("Errors");
  const locale = useLocale();
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const user = session?.user.emailVerified ? session.user : null;

  // Filled from the home page or calculator until the donor types.
  const params = useSearchParams();
  const suggested = params.get("amount") ?? "";
  const [typed, setAmount] = useState<string | null>(null);
  const amount = typed ?? (Number(suggested) > 0 ? suggested : "");
  // A fixed-price gift, also from ?gift=fitr&quantity=4.
  const linked = prices ? giftTypeFromSlug(params.get("gift")) : null;
  const [kind, setKind] = useState<Kind>(() => kindOf(linked));
  const [kaffarah, setKaffarah] = useState<Kaffarah>(() =>
    linked === "KAFFARAH_OATH" ? "KAFFARAH_OATH" : "KAFFARAH_FAST",
  );
  const [quantity, setQuantity] = useState(() => {
    const asked = Number(params.get("quantity"));
    return Number.isInteger(asked) && asked >= 1 && asked <= MAX_GIFT_QUANTITY
      ? asked
      : 1;
  });
  const giftType: GiftType | null =
    !prices || kind === "GENERAL"
      ? null
      : kind === "KAFFARAH"
        ? kaffarah
        : kind;
  // A general gift may name a category, also from ?category=fuqara.
  const categories = useTranslations("Categories");
  const [category, setCategory] = useState<string>(
    () => categoryFromSlug(params.get("category")) ?? "",
  );
  // Monthly is offered for a general or category gift, also ?monthly=1.
  const [monthly, setMonthly] = useState(() => params.get("monthly") === "1");
  const canMonthly = !campaignSlug && !giftType;
  const isMonthly = monthly && canMonthly;
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formRef = useScrollToError(error);

  // On phones the total and the pay button sit far down the form; a bar
  // pinned to the bottom shows the total until the button is on screen.
  const payRef = useRef<HTMLButtonElement>(null);
  const [payInView, setPayInView] = useState(true);
  useEffect(() => {
    const button = payRef.current;
    if (!button) return;
    const watch = new IntersectionObserver(([entry]) =>
      // Hidden once the button is on screen or scrolled past.
      setPayInView(entry.isIntersecting || entry.boundingClientRect.top < 0),
    );
    watch.observe(button);
    return () => watch.disconnect();
  }, []);

  // Next keeps this form alive after you leave the page. Forget the amount
  // then, so an amount from the next link is not ignored.
  useLayoutEffect(() => () => setAmount(null), []);

  // The browser's Back button can restore this page mid-redirect.
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  // A fixed-price gift has its fees added on top; any other gift has them
  // taken out of what the donor types.
  const cents =
    giftType && prices
      ? giftCents(giftType, quantity, prices)
      : Math.round(Number(amount) * 100) || 0;
  const total = giftType && cents ? grossUp(cents, fee) : cents;
  const fees = feesFrom(total, fee);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return setError("CAPTCHA_FAILED");
    const form = new FormData(event.currentTarget);
    const details = isMonthly
      ? {
          recurring: true,
          amountCents: cents,
          category: category || undefined,
          language: locale,
        }
      : {
          campaignSlug,
          category:
            campaignSlug || giftType ? undefined : category || undefined,
          amountCents: cents,
          giftType: giftType ?? undefined,
          giftQuantity: giftType ? quantity : undefined,
          language: locale,
          name: form.get("name") ?? undefined,
          email: form.get("email") ?? undefined,
        };
    // Reused while the details are unchanged, so coming back from Stripe and
    // continuing again is the same donation.
    const signature = JSON.stringify([details, user?.id]);
    const saved = loadCheckout();
    const checkoutId =
      saved?.details === signature ? saved.id : crypto.randomUUID();
    saveCheckout({ id: checkoutId, details: signature });

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/donations/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...details,
          checkoutId,
          turnstileToken: token,
        }),
      });
      const result = await response.json();
      if (response.ok) {
        // Stripe's own payment page. Stay busy while the browser leaves.
        window.location.assign(result.url);
        return;
      }
      if (result.error === "CHECKOUT_CONFLICT") saveCheckout(null);
      setError(result.error ?? "SERVER_ERROR");
    } catch {
      setError("NO_REPLY");
    }
    setBusy(false);
    setAttempt((n) => n + 1);
  }

  // Carries the amount through logging in.
  const back = giftType
    ? `${pathname}?gift=${giftTypeSlug(giftType)}&quantity=${quantity}`
    : cents
      ? `${pathname}?amount=${amount}${isMonthly ? "&monthly=1" : ""}`
      : isMonthly
        ? `${pathname}?monthly=1`
        : pathname;
  const next = `?next=${encodeURIComponent(back)}`;

  // The form reads as numbered steps; the first is only on the donate page.
  const number = new Intl.NumberFormat(locale, { minimumIntegerDigits: 2 });
  let step = 0;
  const nextStep = () => number.format(++step);

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="@container flex flex-col gap-8"
    >
      {prices && (
        <Step number={nextStep()} title={t("kindLabel")}>
          <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
            {KINDS.map((option) => (
              <button
                key={option}
                type="button"
                className="chip flex flex-col items-start gap-1 px-4 py-3.5 text-start"
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
              >
                <span>{t(`kinds.${option}`)}</span>
                <span className="text-xs font-normal opacity-70">
                  {option === "GENERAL"
                    ? t("kindHints.GENERAL")
                    : t(`kindHints.${option}`, {
                        // Kaffarah starts at an oath, the cheaper of the two.
                        price: formatUsd(
                          unitCents(
                            option === "KAFFARAH" ? "KAFFARAH_OATH" : option,
                            prices,
                          ),
                          locale,
                        ),
                      })}
                </span>
              </button>
            ))}
          </div>
        </Step>
      )}

      <Step
        number={nextStep()}
        title={t(giftType ? "steps.count" : "steps.amount")}
      >
        {/* Keyed so switching between amount and count eases in. */}
        <div key={giftType ?? "amount"} className="pop-in flex flex-col gap-4">
          {giftType && prices ? (
            <>
              {kind === "KAFFARAH" && (
                <div className="grid gap-2 @md:grid-cols-2">
                  {(["KAFFARAH_FAST", "KAFFARAH_OATH"] as const).map(
                    (option) => (
                      <button
                        key={option}
                        type="button"
                        className="chip flex flex-col gap-0.5 px-4 py-3.5 text-start"
                        aria-pressed={kaffarah === option}
                        onClick={() => setKaffarah(option)}
                      >
                        <span>{t(`kaffarah.${option}.title`)}</span>
                        <span className="text-xs font-normal opacity-75">
                          {t(`kaffarah.${option}.text`, {
                            price: formatUsd(unitCents(option, prices), locale),
                          })}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              )}
              <div className="flex flex-col gap-1.5 text-sm font-medium">
                <span id="gift-quantity">{t(`quantity.${giftType}`)}</span>
                <div className="flex items-stretch" dir="ltr">
                  <button
                    type="button"
                    className="chip w-14 text-xl"
                    aria-label={t("less")}
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((n) => Math.max(1, n - 1))}
                  >
                    −
                  </button>
                  <input
                    aria-labelledby="gift-quantity"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={MAX_GIFT_QUANTITY}
                    required
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(
                        Math.min(
                          MAX_GIFT_QUANTITY,
                          Math.max(1, Math.floor(Number(e.target.value)) || 1),
                        ),
                      )
                    }
                    className="input font-display w-24 text-center text-2xl"
                  />
                  <button
                    type="button"
                    className="chip w-14 text-xl"
                    aria-label={t("more")}
                    disabled={quantity >= MAX_GIFT_QUANTITY}
                    onClick={() =>
                      setQuantity((n) => Math.min(MAX_GIFT_QUANTITY, n + 1))
                    }
                  >
                    +
                  </button>
                </div>
                <span className="text-xs font-normal text-black/60">
                  {t(`unit.${giftType}`, {
                    price: formatUsd(unitCents(giftType, prices), locale),
                  })}
                </span>
              </div>
            </>
          ) : (
            <>
              {canMonthly && (
                <div
                  role="group"
                  aria-label={t("frequency.label")}
                  className="relative grid grid-cols-2 border border-black/15 bg-white p-1"
                >
                  {/* The green block slides under the chosen option. */}
                  <span
                    aria-hidden="true"
                    className="toggle-thumb bg-forest absolute inset-y-1 w-[calc(50%-0.25rem)]"
                    style={{ insetInlineStart: monthly ? "50%" : "0.25rem" }}
                  />
                  {([false, true] as const).map((option) => (
                    <button
                      key={String(option)}
                      type="button"
                      className="relative cursor-pointer py-2.5 font-medium transition-colors duration-300 aria-pressed:text-white"
                      aria-pressed={monthly === option}
                      onClick={() => setMonthly(option)}
                    >
                      {t(option ? "frequency.monthly" : "frequency.once")}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 @md:grid-cols-4">
                {presetAmounts.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="chip font-display py-3 text-xl"
                    aria-pressed={amount === String(value)}
                    onClick={() => setAmount(String(value))}
                  >
                    {formatUsd(value * 100, locale, { whole: true })}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-1.5 text-sm font-medium">
                {t("amount")}
                <span className="relative" dir="ltr">
                  <span
                    aria-hidden="true"
                    className="font-display pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl text-black/35"
                  >
                    $
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    name="amount"
                    min={limits.minCents / 100}
                    max={limits.maxCents / 100}
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="input font-display ps-10 text-2xl"
                  />
                </span>
              </label>
              {total > 0 && (
                <p className="pop-in text-forest -mt-2 flex items-center gap-2 text-sm font-medium">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4 fill-none stroke-current"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  <span>
                    {t(isMonthly ? "reachesCauseMonthly" : "reachesCause", {
                      amount: formatUsd(fees.netCents, locale),
                    })}
                  </span>
                </p>
              )}
              {!campaignSlug && (
                <div className="flex flex-col gap-1.5 text-sm font-medium">
                  <label htmlFor="donate-category">
                    {categories("donateLabel")}
                  </label>
                  <FormSelect
                    id="donate-category"
                    name="category"
                    value={category}
                    onValueChange={setCategory}
                    className="h-auto rounded-none border-black/15 bg-white py-3 ps-4 pe-3 text-base font-normal data-[size=default]:h-auto focus-visible:border-forest focus-visible:ring-4 focus-visible:ring-lime/60"
                    options={[
                      { value: "", label: categories("donateAny") },
                      ...ZAKAT_CATEGORIES.map((key) => ({
                        value: key,
                        label: categories(`items.${key}.name`),
                      })),
                    ]}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </Step>

      <Step number={nextStep()} title={t("steps.details")}>
        {user ? (
          <p className="text-sm">{t("signedInAs", { email: user.email })}</p>
        ) : isMonthly ? (
          <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {t("monthlyLogin")}
            <Link href={`/login${next}`} className="font-semibold underline">
              <LoginLabel />
            </Link>
            <Link href={`/signup${next}`} className="font-semibold underline">
              {t("createAccount")}
            </Link>
          </p>
        ) : (
          <div className="grid gap-4 @md:grid-cols-2">
            <Field label={t("name")} name="name" autoComplete="name" required />
            <Field
              label={t("email")}
              name="email"
              type="email"
              autoComplete="email"
              dir="ltr"
              required
            />
          </div>
        )}
      </Step>

      {/* Like a receipt: each fee on a dotted line, then the total. */}
      <section
        aria-label={t("breakdown.title")}
        className="bg-paper flex flex-col gap-3 border border-dashed border-black/20 px-5 py-5 sm:px-6"
      >
        <h2 className="kicker">{t("breakdown.title")}</h2>
        <dl className="flex flex-col gap-2 text-sm">
          {total > 0 && (
            <>
              {giftType && <Line label={t("breakdown.gift")} value={cents} />}
              <Line
                label={t("breakdown.card")}
                value={fees.stripeFeeCents}
                muted
              />
              {fees.platformFeeCents > 0 && (
                <Line
                  label={t("breakdown.platform")}
                  value={fees.platformFeeCents}
                  muted
                />
              )}
              <Line label={t("breakdown.cause")} value={fees.netCents} />
            </>
          )}
          <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-black/15 pt-3">
            <dt className="text-base font-semibold">
              {t(isMonthly ? "monthlyTotal" : "breakdown.total")}
            </dt>
            <dd className="font-display text-forest text-4xl tabular-nums">
              <bdi>
                <AnimatedNumber
                  value={total}
                  format={(c) => formatUsd(c, locale)}
                />
              </bdi>
            </dd>
          </div>
        </dl>
        {total > 0 && (
          <p className="text-xs text-black/55">
            {t(giftType ? "breakdown.addedNote" : "breakdown.takenNote")}
          </p>
        )}
        {isMonthly && (
          <p className="text-forest text-xs font-medium">{t("monthlyNote")}</p>
        )}
      </section>

      <div className="flex flex-col gap-4">
        <Turnstile
          key={attempt}
          onToken={setToken}
          failed={problems("captchaLoad")}
        />
        {error === "LOGIN_REQUIRED" ? (
          <p
            key={attempt}
            role="alert"
            className="shake flex flex-wrap gap-3 text-ink font-semibold"
          >
            {t("loginRequired")}
            <Link href={`/login${next}`} className="underline">
              <LoginLabel />
            </Link>
            <Link href={`/signup${next}`} className="underline">
              {t("createAccount")}
            </Link>
          </p>
        ) : error ? (
          <p key={attempt} role="alert" className="shake text-red-600">
            {error === "CAPTCHA_FAILED"
              ? problems("captcha")
              : error === "NO_REPLY"
                ? problems("noReply")
                : error === "AMOUNT_OUT_OF_RANGE"
                  ? problems("amountRange", {
                      min: formatUsd(limits.minCents, locale),
                      max: formatUsd(limits.maxCents, locale),
                    })
                  : t(messageKeys[error] ?? "failed")}
          </p>
        ) : null}
        <button
          ref={payRef}
          className={buttonClass}
          disabled={busy || (isMonthly && !user)}
        >
          {busy ? (
            <>
              <Spinner />
              {t("working")}
            </>
          ) : (
            t(isMonthly ? "startMonthly" : "continue")
          )}
        </button>
        <LegalNotice kind="donate" />
        <p className="text-center text-sm text-balance text-black/60">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="me-1.5 inline size-4 fill-none stroke-current align-[-3px]"
            strokeWidth="2"
          >
            <path d="M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3" />
          </svg>
          {t("stripeNote")}
        </p>
      </div>

      {total > 0 && !payInView && (
        <BottomBar>
          <div className="flex flex-col">
            <span className="text-xs text-black/60">
              {t(isMonthly ? "monthlyTotal" : "breakdown.total")}
            </span>
            <span className="font-display text-forest text-2xl tabular-nums">
              <bdi>
                <AnimatedNumber
                  value={total}
                  format={(c) => formatUsd(c, locale)}
                />
              </bdi>
            </span>
          </div>
          <button
            type="button"
            className="btn-primary ms-auto px-5 py-3"
            onClick={() =>
              payRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "center",
              })
            }
          >
            {t("reviewPay")}
          </button>
        </BottomBar>
      )}
    </form>
  );
}

/** A small turning ring for buttons that are waiting. */
export function Spinner() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-5 animate-spin fill-none stroke-current motion-reduce:animate-none"
      strokeWidth="2.5"
    >
      <circle cx="12" cy="12" r="9" className="opacity-25" />
      <path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" />
    </svg>
  );
}

/** One numbered part of the form, set off by a hairline. */
function Step({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-4 border-t border-black/10 pt-7 first:border-t-0 first:pt-0">
      <h2 className="flex items-baseline gap-3 text-lg font-semibold">
        <span
          aria-hidden="true"
          className="font-display text-lime-deep text-2xl tabular-nums"
        >
          {number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A receipt line: the label, a dotted leader, then the amount. */
function Line({
  label,
  value,
  muted = false,
}: {
  label: string;
  value: number;
  muted?: boolean;
}) {
  const locale = useLocale();
  return (
    <div
      className={`flex items-baseline gap-2 ${muted ? "text-black/60" : "font-medium"}`}
    >
      <dt className="flex flex-1 items-baseline gap-2 after:flex-1 after:translate-y-[-3px] after:border-b after:border-dotted after:border-black/25 after:content-['']">
        {label}
      </dt>
      <dd className="tabular-nums">
        <bdi>{formatUsd(value, locale)}</bdi>
      </dd>
    </div>
  );
}

function LoginLabel() {
  return useTranslations("Nav")("login");
}
