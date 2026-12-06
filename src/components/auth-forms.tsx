"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { buttonClass, Field } from "./form";
import { Turnstile } from "./turnstile";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

/** Where to go afterwards: only a path on this site. */
function destination() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && /^\/(?![/\\])/.test(next) ? next : "/";
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const t = useTranslations("Auth");
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");
  const needsCaptcha = mode !== "reset";
  const problem = (status: number) => t(status === 429 ? "tooMany" : "failed");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    const fetchOptions = { headers: { "x-captcha-response": token } };
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { error } = await authClient.signUp.email({
          name: text("name"),
          email: text("email"),
          password: text("password"),
          callbackURL: destination(),
          fetchOptions,
        });
        if (error) setMessage(problem(error.status));
        else setDone(t("checkEmail"));
      } else if (mode === "login") {
        const { error } = await authClient.signIn.email({
          email: text("email"),
          password: text("password"),
          callbackURL: destination(),
          fetchOptions,
        });
        if (error?.status === 403) setMessage(t("verifyFirst"));
        else if (error) setMessage(problem(error.status));
        else window.location.assign(destination());
      } else if (mode === "forgot") {
        const { error } = await authClient.requestPasswordReset({
          email: text("email"),
          redirectTo: "/reset-password",
          fetchOptions,
        });
        if (error) setMessage(problem(error.status));
        else setDone(t("checkEmail"));
      } else {
        const { error } = await authClient.resetPassword({
          newPassword: text("password"),
          token: new URLSearchParams(window.location.search).get("token") ?? "",
        });
        if (error) setMessage(problem(error.status));
        else setDone(t("passwordSet"));
      }
    } finally {
      setBusy(false);
      setAttempt((n) => n + 1);
    }
  }

  if (done) return <p role="status">{done}</p>;

  const action = mode === "forgot" ? "sendLink" : mode;
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {mode === "signup" && (
        <Field label={t("name")} name="name" autoComplete="name" required />
      )}
      {mode !== "reset" && (
        <Field
          label={t("email")}
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          required
        />
      )}
      {mode !== "forgot" && (
        <Field
          label={t("password")}
          name="password"
          type="password"
          dir="ltr"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          minLength={mode === "login" ? undefined : 10}
          required
        />
      )}
      {needsCaptcha && <Turnstile key={attempt} onToken={setToken} />}
      {message && (
        <p role="alert" className="text-red-600">
          {message}
        </p>
      )}
      <button
        className={buttonClass}
        disabled={busy || (needsCaptcha && !token)}
      >
        {t(action)}
      </button>
      {mode === "login" && (
        <p className="flex flex-wrap gap-3 text-sm">
          <Link href="/forgot-password" className="underline">
            {t("forgot")}
          </Link>
          <span>{t("noAccount")}</span>
          <Link href="/signup" className="underline">
            {t("signup")}
          </Link>
        </p>
      )}
    </form>
  );
}
