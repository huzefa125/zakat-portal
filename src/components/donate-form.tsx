"use client";

import { FormSelect } from "@/components/form-select";
import { useScrollToError } from "@/components/use-scroll-to-error";
import {
  HandHeart,
  Landmark,
  Lock,
  Moon,
  Scale,
  Utensils,
  type LucideIcon,
} from "lucide-react";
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
  purposeFromSlug,
  purposeSlug,
  unitCents,
  type GiftPrices,
  type GiftPurpose,
  type GiftType,
} from "@/modules/donations/gift-types";
import { AnimatedNumber } from "./animated-number";
import { BottomBar } from "./bottom-bar";
import { LegalNotice } from "./legal-notice";
import { Turnstile } from "./turnstile";

/**
 * What the donor is giving. Zakat and Sadaqah take any amount; the other
 * three are fixed-price gifts. Kaffarah then asks: fast or oath?
 */
type Kind = GiftPurpose | "FITR" | "FIDYA" | "KAFFARAH";
const FIXED_KINDS = ["FITR", "FIDYA", "KAFFARAH"] as const;
type Kaffarah = "KAFFARAH_FAST" | "KAFFARAH_OATH";

const ICONS: Record<Kind, LucideIcon> = {
  ZAKAT: Landmark,
  SADAQAH: HandHeart,
  FITR: Moon,
  FIDYA: Utensils,
  KAFFARAH: Scale,
};

const kindOf = (type: GiftType | null, purpose: GiftPurpose | null): Kind =>
  !type
    ? (purpose ?? "ZAKAT")
    : type.startsWith("KAFFARAH")
      ? "KAFFARAH"
      : (type as Kind);

const messageKeys: Record<string, string> = {
  PRICE_CHANGED: "priceChanged",
  TOO_MANY_REQUESTS: "tooMany",
  PAYMENTS_NOT_CONFIGURED: "unavailable",
};

/** A choice button: a thin rounded box, outlined in green when chosen. */
const choice =
  "cursor-pointer rounded-lg border border-black/10 bg-white transition hover:border-black/25 aria-pressed:border-emerald-deep aria-pressed:bg-emerald-deep/[0.04] aria-pressed:ring-1 aria-pressed:ring-emerald-deep disabled:cursor-not-allowed disabled:opacity-40";
/** A text box. */
const field =
  "h-12 w-full rounded-lg border border-black/15 bg-white px-4 text-base outline-none transition focus:border-emerald-deep focus:ring-4 focus:ring-emerald-deep/10";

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
  // A fixed-price gift, also from ?gift=fitr&quantity=4; or ?purpose=sadaqah.
  const linked = prices ? giftTypeFromSlug(params.get("gift")) : null;
  const [kind, setKind] = useState<Kind>(() =>
    kindOf(linked, purposeFromSlug(params.get("purpose"))),
  );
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
    !prices || kind === "ZAKAT" || kind === "SADAQAH"
      ? null
      : kind === "KAFFARAH"
        ? kaffarah
        : kind;
  const purpose: GiftPurpose | null = giftType
    ? null
    : kind === "SADAQAH"
      ? "SADAQAH"
      : "ZAKAT";
  // A Zakat gift may name a category, also from ?category=fuqara.
  const categories = useTranslations("Categories");
  const [category, setCategory] = useState<string>(
    () => categoryFromSlug(params.get("category")) ?? "",
  );
  const canCategory = !campaignSlug && purpose === "ZAKAT";
  const chosenCategory = canCategory ? category : "";
  // Monthly is offered for Zakat or Sadaqah, also ?monthly=1.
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
  const money = (c: number) => formatUsd(c, locale);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return setError("CAPTCHA_FAILED");
    const form = new FormData(event.currentTarget);
    const details = isMonthly
      ? {
          recurring: true,
          amountCents: cents,
          category: chosenCategory || undefined,
          purpose: purpose ?? undefined,
          language: locale,
        }
      : {
          campaignSlug,
          category:
            campaignSlug || giftType ? undefined : chosenCategory || undefined,
          amountCents: cents,
          giftType: giftType ?? undefined,
          giftQuantity: giftType ? quantity : undefined,
          purpose: purpose ?? undefined,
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

  // Carries the choice through logging in.
  const query = new URLSearchParams();
  if (giftType) {
    query.set("gift", giftTypeSlug(giftType));
    query.set("quantity", String(quantity));
  } else {
    if (purpose === "SADAQAH") query.set("purpose", purposeSlug(purpose));
    if (cents) query.set("amount", amount);
    if (isMonthly) query.set("monthly", "1");
  }
  const back = query.size ? `${pathname}?${query}` : pathname;
  const next = `?next=${encodeURIComponent(back)}`;

  const kindHint = (option: Kind) =>
    option === "ZAKAT" || option === "SADAQAH" || !prices
      ? t(`kindHints.${option}`)
      : t(`kindHints.${option}`, {
          // Kaffarah starts at an oath, the cheaper of the two.
          price: money(
            unitCents(option === "KAFFARAH" ? "KAFFARAH_OATH" : option, prices),
          ),
        });

  let step = 0;

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      className="@container flex flex-col gap-8"
    >
      <Step number={++step} title={t("kindLabel")}>
        <div className="grid grid-cols-2 gap-3">
          {(["ZAKAT", "SADAQAH"] as const).map((option) => {
            const Icon = ICONS[option];
            return (
              <button
                key={option}
                type="button"
                className={`${choice} flex flex-col items-start gap-3 p-4 text-start`}
                aria-pressed={kind === option}
                onClick={() => setKind(option)}
              >
                <span className="bg-emerald-deep/[0.07] text-emerald-deep flex size-9 items-center justify-center rounded-full">
                  <Icon aria-hidden className="size-[18px]" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{t(`kinds.${option}`)}</span>
                  <span className="text-xs text-black/55">
                    {kindHint(option)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        {prices && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-black/50">
              {t("otherKinds")}
            </span>
            <div className="grid grid-cols-1 gap-2 @md:grid-cols-3">
              {FIXED_KINDS.map((option) => {
                const Icon = ICONS[option];
                return (
                  <button
                    key={option}
                    type="button"
                    className={`${choice} flex items-center gap-3 px-3 py-2.5 text-start`}
                    aria-pressed={kind === option}
                    onClick={() => setKind(option)}
                  >
                    <Icon
                      aria-hidden
                      className="text-emerald-deep size-4 shrink-0"
                    />
                    <span className="flex min-w-0 flex-col">
                      <span className="text-sm font-medium">
                        {t(`kinds.${option}`)}
                      </span>
                      <span className="truncate text-xs text-black/50">
                        {kindHint(option)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </Step>

      <Step
        number={++step}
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
                        className={`${choice} flex flex-col gap-0.5 px-4 py-3 text-start`}
                        aria-pressed={kaffarah === option}
                        onClick={() => setKaffarah(option)}
                      >
                        <span className="text-sm font-medium">
                          {t(`kaffarah.${option}.title`)}
                        </span>
                        <span className="text-xs text-black/55">
                          {t(`kaffarah.${option}.text`, {
                            price: money(unitCents(option, prices)),
                          })}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              )}
              <div className="flex flex-col gap-2 text-sm font-medium">
                <span id="gift-quantity">{t(`quantity.${giftType}`)}</span>
                <div className="flex items-stretch gap-2" dir="ltr">
                  <button
                    type="button"
                    className={`${choice} w-12 text-xl`}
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
                    className={`${field} w-24 text-center text-xl font-semibold`}
                  />
                  <button
                    type="button"
                    className={`${choice} w-12 text-xl`}
                    aria-label={t("more")}
                    disabled={quantity >= MAX_GIFT_QUANTITY}
                    onClick={() =>
                      setQuantity((n) => Math.min(MAX_GIFT_QUANTITY, n + 1))
                    }
                  >
                    +
                  </button>
                </div>
                <span className="text-xs font-normal text-black/55">
                  {t(`unit.${giftType}`, {
                    price: money(unitCents(giftType, prices)),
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
                  className="grid grid-cols-2 gap-1 rounded-lg bg-black/[0.05] p-1"
                >
                  {([false, true] as const).map((option) => (
                    <button
                      key={String(option)}
                      type="button"
                      className="cursor-pointer rounded-md py-2 text-sm font-medium text-black/60 transition aria-pressed:bg-white aria-pressed:text-black aria-pressed:shadow-sm"
                      aria-pressed={monthly === option}
                      onClick={() => setMonthly(option)}
                    >
                      {t(option ? "frequency.monthly" : "frequency.once")}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-4 gap-2">
                {presetAmounts.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={`${choice} h-12 text-base font-semibold tabular-nums`}
                    aria-pressed={amount === String(value)}
                    onClick={() => setAmount(String(value))}
                  >
                    {formatUsd(value * 100, locale, { whole: true })}
                  </button>
                ))}
              </div>
              <label className="flex flex-col gap-2 text-sm font-medium">
                {t("amount")}
                <span className="relative" dir="ltr">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg text-black/40"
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
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className={`${field} ps-9 text-lg font-semibold tabular-nums`}
                  />
                </span>
              </label>
              {canCategory && (
                <div className="flex flex-col gap-2 text-sm font-medium">
                  <label htmlFor="donate-category">
                    {categories("donateLabel")}
                  </label>
                  <FormSelect
                    id="donate-category"
                    name="category"
                    value={category}
                    onValueChange={setCategory}
                    className="focus-visible:border-emerald-deep focus-visible:ring-emerald-deep/10 h-12 rounded-lg border-black/15 bg-white ps-4 pe-3 text-base font-normal data-[size=default]:h-12 focus-visible:ring-4"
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

      <Step number={++step} title={t("steps.details")}>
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
            <label className="flex flex-col gap-2 text-sm font-medium">
              {t("name")}
              <input
                name="name"
                autoComplete="name"
                required
                className={field}
              />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              {t("email")}
              <input
                name="email"
                type="email"
                autoComplete="email"
                dir="ltr"
                required
                className={field}
              />
            </label>
          </div>
        )}
      </Step>

      <section
        aria-label={t("breakdown.title")}
        className="bg-canvas flex flex-col gap-3 rounded-xl p-5"
      >
        {total > 0 && (
          <dl className="flex flex-col gap-1.5 text-sm">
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
          </dl>
        )}
        <div
          className={`flex items-baseline justify-between gap-4 ${total > 0 ? "border-t border-black/10 pt-3" : ""}`}
        >
          <span className="font-semibold">
            {t(isMonthly ? "monthlyTotal" : "breakdown.total")}
          </span>
          <span className="text-emerald-deep text-3xl font-semibold tabular-nums">
            <bdi>
              <AnimatedNumber value={total} format={money} />
            </bdi>
          </span>
        </div>
        {total > 0 && (
          <p className="text-xs text-black/55">
            {t(giftType ? "breakdown.addedNote" : "breakdown.takenNote")}
          </p>
        )}
        {isMonthly && (
          <p className="text-emerald-deep text-xs font-medium">
            {t("monthlyNote")}
          </p>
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
            className="shake text-ink flex flex-wrap gap-3 font-semibold"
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
                      min: money(limits.minCents),
                      max: money(limits.maxCents),
                    })
                  : t(messageKeys[error] ?? "failed")}
          </p>
        ) : null}
        <button
          ref={payRef}
          className="bg-emerald-deep hover:bg-emerald flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-lg text-base font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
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
        <p className="flex items-center justify-center gap-1.5 text-center text-xs text-black/55">
          <Lock aria-hidden className="size-3.5 shrink-0" />
          {t("stripeNote")}
        </p>
        <LegalNotice kind="donate" />
      </div>

      {total > 0 && !payInView && (
        <BottomBar>
          <div className="flex flex-col">
            <span className="text-xs text-black/60">
              {t(isMonthly ? "monthlyTotal" : "breakdown.total")}
            </span>
            <span className="text-emerald-deep text-2xl font-semibold tabular-nums">
              <bdi>
                <AnimatedNumber value={total} format={money} />
              </bdi>
            </span>
          </div>
          <button
            type="button"
            className="bg-emerald-deep ms-auto rounded-lg px-5 py-3 text-sm font-semibold text-white"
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

/** One numbered part of the form. */
function Step({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  const locale = useLocale();
  return (
    <section className="flex flex-col gap-4">
      <h2 className="flex items-center gap-3 text-lg font-semibold">
        <span
          aria-hidden="true"
          className="bg-emerald-deep flex size-7 shrink-0 items-center justify-center rounded-full text-sm text-white tabular-nums"
        >
          {new Intl.NumberFormat(locale).format(number)}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A summary line: the label, then the amount. */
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
      className={`flex items-baseline justify-between gap-4 ${muted ? "text-black/55" : "font-medium"}`}
    >
      <dt>{label}</dt>
      <dd className="tabular-nums">
        <bdi>{formatUsd(value, locale)}</bdi>
      </dd>
    </div>
  );
}

function LoginLabel() {
  return useTranslations("Nav")("login");
}
