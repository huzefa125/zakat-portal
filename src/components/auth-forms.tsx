"use client";

import { useScrollToError } from "@/components/use-scroll-to-error";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { authProblem } from "@/lib/auth-problem";
import { safePath } from "@/lib/safe-path";
import { buttonClass, Field } from "./form";
import { useSearchMatch } from "./form-guard";
import { LegalNotice } from "./legal-notice";
import { Turnstile } from "./turnstile";

export type AuthMode = "login" | "signup" | "forgot" | "reset";

/** Where to go afterwards: only a path on this site. */
function destination() {
  const next = new URLSearchParams(window.location.search).get("next");
  return safePath(next, window.location.origin);
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const t = useTranslations("Auth");
  const router = useRouter();
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const formRef = useScrollToError(message);
  const [done, setDone] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const needsCaptcha = mode !== "reset";
  const problems = useTranslations("Errors");
  const brokenLink = useSearchMatch(/[?&]error=/) && mode === "reset";
  const [expired, setExpired] = useState(false);
  const problem = (error: { status: number; code?: string }) => {
    const kind = authProblem(error);
    if (kind === "tooMany") return t("tooMany");
    if (kind === "unverified") return t("verifyFirst");
    if (kind !== "refused") return problems(kind);
    return mode === "login" ? problems("wrongLogin") : t("failed");
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (needsCaptcha && !token) return setMessage(problems("captcha"));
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
        if (error) setMessage(problem(error));
        else setDone(t("checkEmail"));
      } else if (mode === "login") {
        const { data, error } = await authClient.signIn.email({
          email: text("email"),
          password: text("password"),
          callbackURL: destination(),
          fetchOptions,
        });
        if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
          // Only admin accounts have two-factor; the admin login asks for the code.
          router.push("/admin/login");
          return;
        }
        if (error) setMessage(problem(error));
        else window.location.assign(destination());
      } else if (mode === "forgot") {
        const { error } = await authClient.requestPasswordReset({
          email: text("email"),
          redirectTo: "/reset-password",
          fetchOptions,
        });
        if (error) setMessage(problem(error));
        else setDone(t("checkEmail"));
      } else {
        const { error } = await authClient.resetPassword({
          newPassword: text("password"),
          token: new URLSearchParams(window.location.search).get("token") ?? "",
        });
        if (error?.status === 400) setExpired(true);
        else if (error) setMessage(problem(error));
        else setDone(t("passwordSet"));
      }
    } finally {
      setBusy(false);
      setAttempt((n) => n + 1);
    }
  }

  if (done) return <p role="status">{done}</p>;
  if (brokenLink || expired)
    return (
      <div role="alert" className="flex flex-col items-start gap-4">
        <p className="text-red-600">{problems("resetExpired")}</p>
        <Link href="/forgot-password" className="btn-primary">
          {problems("resetAgain")}
        </Link>
      </div>
    );

  const action = mode === "forgot" ? "sendLink" : mode;
  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4">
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
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {t(mode === "login" ? "passwordLogin" : "password")}
          <span className="relative">
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              dir="ltr"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              minLength={mode === "login" ? undefined : 10}
              required
              className="input pe-20 font-normal"
            />
            <button
              type="button"
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute end-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-none px-3 py-1.5 text-xs text-black/60 hover:bg-black/5 hover:text-black"
            >
              {t(showPassword ? "hide" : "show")}
            </button>
          </span>
        </label>
      )}
      {needsCaptcha && (
        <Turnstile
          key={attempt}
          onToken={setToken}
          failed={problems("captchaLoad")}
        />
      )}
      {message && (
        <p role="alert" className="text-red-600">
          {message}
        </p>
      )}
      <button className={buttonClass} disabled={busy}>
        {t(action)}
      </button>
      {mode === "signup" && <LegalNotice kind="signup" />}
      {mode === "login" && (
        <p className="flex flex-wrap justify-between gap-3 text-sm">
          <Link
            href="/forgot-password"
            className="text-black/60 underline-offset-4 hover:text-black hover:underline"
          >
            {t("forgot")}
          </Link>
          <span className="text-black/60">
            {t("noAccount")}{" "}
            <Link
              href="/signup"
              className="text-forest font-medium underline-offset-4 hover:underline"
            >
              {t("signup")}
            </Link>
          </span>
        </p>
      )}
    </form>
  );
}
