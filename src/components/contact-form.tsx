"use client";

import { useScrollToError } from "@/components/use-scroll-to-error";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { buttonClass, Field } from "./form";
import { Turnstile } from "./turnstile";

const topics = ["general", "donation", "receipt", "campaign"] as const;

const errors: Record<string, string> = {
  TOO_MANY_REQUESTS: "tooMany",
  CAPTCHA_FAILED: "captcha",
  NOT_CONFIGURED: "unavailable",
};

export function ContactForm() {
  const t = useTranslations("Contact");
  const problems = useTranslations("Errors");
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const formRef = useScrollToError(message);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return setMessage(problems("captcha"));
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(form),
          turnstileToken: token,
        }),
      });
      if (response.ok) {
        setSent(true);
        return;
      }
      const { error } = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      setMessage(t(errors[error ?? ""] ?? "failed"));
    } catch {
      setMessage(problems("noReply"));
    } finally {
      setBusy(false);
      setAttempt((n) => n + 1);
    }
  }

  if (sent) {
    return (
      <div
        role="status"
        className="flex flex-col items-center gap-3 py-10 text-center"
      >
        <span className="bg-lime flex size-14 items-center justify-center rounded-full">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-6 fill-none stroke-current"
            strokeWidth="2.5"
          >
            <path d="m5 12 5 5 9-10" />
          </svg>
        </span>
        <h2 className="text-2xl">{t("sentTitle")}</h2>
        <p className="max-w-xs text-sm text-black/60">{t("sentText")}</p>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("name")}
          name="name"
          autoComplete="name"
          maxLength={100}
          required
        />
        <Field
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          maxLength={200}
          required
        />
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-medium">{t("topic")}</legend>
        <div className="flex flex-wrap gap-2">
          {topics.map((topic, index) => (
            <label key={topic} className="cursor-pointer">
              <input
                type="radio"
                name="topic"
                value={topic}
                defaultChecked={index === 0}
                className="peer sr-only"
              />
              <span className="peer-checked:bg-forest peer-focus-visible:ring-lime/60 block rounded-none border border-black/15 px-4 py-2 text-sm transition peer-checked:border-transparent peer-checked:text-white peer-focus-visible:ring-4 hover:border-black/40">
                {t(`topics.${topic}`)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex flex-col gap-1.5 text-sm font-medium">
        {t("message")}
        <textarea
          name="message"
          rows={5}
          minLength={10}
          maxLength={5000}
          required
          className="input resize-y font-normal"
        />
      </label>
      <Turnstile
        key={attempt}
        onToken={setToken}
        failed={problems("captchaLoad")}
      />
      {message && (
        <p role="alert" className="text-red-600">
          {message}
        </p>
      )}
      <button className={buttonClass} disabled={busy}>
        {busy ? t("sending") : t("send")}
      </button>
    </form>
  );
}
