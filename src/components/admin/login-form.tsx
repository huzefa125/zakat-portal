"use client";

import { useScrollToError } from "@/components/use-scroll-to-error";
import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { authMessage, CAPTCHA } from "@/lib/auth-problem";
import { Turnstile } from "../turnstile";

/** Only a path inside the admin panel. */
function destination() {
  const next = new URLSearchParams(window.location.search).get("next");
  return next && /^\/admin(\/|$)/.test(next) ? next : "/admin";
}

export function AdminLoginForm() {
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  /** The password was right and an authenticator code is needed next. */
  const [needsCode, setNeedsCode] = useState(false);
  const formRef = useScrollToError(message);
  const onToken = useCallback((value: string) => setToken(value), []);

  if (needsCode) return <CodeStep />;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return setMessage(CAPTCHA);
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    const { data, error } = await authClient.signIn.email({
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      fetchOptions: { headers: { "x-captcha-response": token } },
    });
    if (!error) {
      if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
        setNeedsCode(true);
        setBusy(false);
        return;
      }
      window.location.assign(destination());
      return;
    }
    setMessage(
      authMessage(
        error,
        "That email and password don't match. Check both and try again.",
      ),
    );
    // A Turnstile token works once, so get a fresh one.
    setAttempt((n) => n + 1);
    setBusy(false);
  }

  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">Password</Label>
          <Link
            href="/admin/forgot-password"
            className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      <Turnstile key={attempt} onToken={onToken} />
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}

/**
 * Second sign-in step: the 6-digit code from the authenticator app, or one of
 * the backup codes saved when two-factor was set up.
 */
function CodeStep() {
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const formRef = useScrollToError(message);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(
      new FormData(event.currentTarget).get("code") ?? "",
    ).replace(/\s/g, "");
    setBusy(true);
    setMessage("");
    const { error } = backup
      ? await authClient.twoFactor.verifyBackupCode({ code })
      : await authClient.twoFactor.verifyTotp({ code });
    if (!error) {
      window.location.assign(destination());
      return;
    }
    setMessage(
      authMessage(
        error,
        error.status === 401 && /expired|session/i.test(error.message ?? "")
          ? "This sign-in has expired. Reload the page and start again."
          : "That code is not right. Try again.",
      ),
    );
    setBusy(false);
  }

  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4">
      <div key={backup ? "backup" : "totp"} className="flex flex-col gap-2">
        <Label htmlFor="code">
          {backup ? "Backup code" : "Code from your authenticator app"}
        </Label>
        <Input
          id="code"
          name="code"
          autoComplete="one-time-code"
          inputMode={backup ? "text" : "numeric"}
          data-missing={
            backup
              ? "Enter one of your backup codes."
              : "Enter the 6-digit code."
          }
          data-invalid="Enter the 6 numbers your app shows."
          pattern={backup ? undefined : "[0-9 ]{6,7}"}
          autoFocus
          required
        />
      </div>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Checking..." : "Continue"}
      </Button>
      <button
        type="button"
        onClick={() => {
          setBackup((b) => !b);
          setMessage("");
        }}
        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
      >
        {backup
          ? "Use the authenticator app instead"
          : "Lost your phone? Use a backup code"}
      </button>
    </form>
  );
}
