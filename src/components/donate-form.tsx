"use client";

import { FormSelect } from "@/components/form-select";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useState, type FormEvent } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { presetAmounts } from "@/lib/amounts";
import { authClient } from "@/lib/auth-client";
import { loadCheckout, saveCheckout } from "@/lib/checkout-memory";
import { formatUsd } from "@/lib/money";
import {
  categoryFromSlug,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";
import { coverFeeCents } from "@/modules/donations/fees";
import { buttonClass, Field } from "./form";
import { LegalNotice } from "./legal-notice";
import { Turnstile } from "./turnstile";

type Fee = { percentBps: number; fixedCents: number };

const messageKeys: Record<string, string> = {
  AMOUNT_OUT_OF_RANGE: "outOfRange",
  CAPTCHA_FAILED: "captcha",
  TOO_MANY_REQUESTS: "tooMany",
  PAYMENTS_NOT_CONFIGURED: "unavailable",
};

export function DonateForm({
  campaignSlug,
  fee,
}: {
  campaignSlug?: string;
  fee: Fee;
}) {
  const t = useTranslations("Donate");
  const locale = useLocale();
  const pathname = usePathname();
  const { data: session } = authClient.useSession();
  const user = session?.user.emailVerified ? session.user : null;

  // Filled from the home page or calculator until the donor types.
  const params = useSearchParams();
  const suggested = params.get("amount") ?? "";
  const [typed, setAmount] = useState<string | null>(null);
  const amount = typed ?? (Number(suggested) > 0 ? suggested : "");
  const [coverFee, setCoverFee] = useState(false);
  // A general gift may name a category, also from ?category=fuqara.
  const categories = useTranslations("Categories");
  const [category, setCategory] = useState<string>(
    () => categoryFromSlug(params.get("category")) ?? "",
  );
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const formRef = useScrollToError(error);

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

  const cents = Math.round(Number(amount) * 100) || 0;
  const feeCents = cents
    ? coverFeeCents(cents, fee.percentBps, fee.fixedCents)
    : 0;
  const total = cents + (coverFee ? feeCents : 0);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return setError("CAPTCHA_FAILED");
    const form = new FormData(event.currentTarget);
    const details = {
      campaignSlug,
      category: campaignSlug ? undefined : category || undefined,
      amountCents: cents,
      coverFee,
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
      setError(result.error);
    } catch {
      setError("SERVER_ERROR");
    }
    setBusy(false);
    setAttempt((n) => n + 1);
  }

  // Carries the amount through logging in.
  const back = cents ? `${pathname}?amount=${amount}` : pathname;
  const next = `?next=${encodeURIComponent(back)}`;
  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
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
      <Field
        label={t("amount")}
        type="number"
        inputMode="decimal"
        min="1"
        step="0.01"
        required
        dir="ltr"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      {!campaignSlug && (
        <div className="flex flex-col gap-1.5 text-sm font-medium">
          <label htmlFor="donate-category">{categories("donateLabel")}</label>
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
      <label className="bg-brand-50 flex cursor-pointer items-center gap-3 rounded-none px-4 py-3 text-sm">
        <input
          type="checkbox"
          className="accent-forest size-4"
          checked={coverFee}
          onChange={(e) => setCoverFee(e.target.checked)}
        />
        {t("coverFee", { fee: formatUsd(feeCents, locale) })}
      </label>
      {user ? (
        <p className="text-sm">{t("signedInAs", { email: user.email })}</p>
      ) : (
        <>
          <Field label={t("name")} name="name" autoComplete="name" required />
          <Field
            label={t("email")}
            name="email"
            type="email"
            autoComplete="email"
            dir="ltr"
            required
          />
        </>
      )}
      <p className="bg-cream rounded-none px-5 py-3 text-lg font-medium">
        {t("total", { total: formatUsd(total, locale) })}
      </p>
      <Turnstile key={attempt} onToken={setToken} />
      {error === "LOGIN_REQUIRED" ? (
        <p role="alert" className="flex flex-wrap gap-3 text-ink font-semibold">
          {t("loginRequired")}
          <Link href={`/login${next}`} className="underline">
            <LoginLabel />
          </Link>
          <Link href={`/signup${next}`} className="underline">
            {t("createAccount")}
          </Link>
        </p>
      ) : error ? (
        <p role="alert" className="text-red-600">
          {t(messageKeys[error] ?? "failed")}
        </p>
      ) : null}
      <button className={buttonClass} disabled={busy || !cents}>
        {busy ? t("working") : t("continue")}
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
    </form>
  );
}

function LoginLabel() {
  return useTranslations("Nav")("login");
}
