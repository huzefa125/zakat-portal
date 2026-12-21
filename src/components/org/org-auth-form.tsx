"use client";

import { useFieldErrors } from "@/components/use-field-errors";
import { useScrollToError } from "@/components/use-scroll-to-error";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

/** Sign in, or create a login for a new organization (email must be verified). */
export function OrgAuthForm({ mode }: { mode: "login" | "signup" }) {
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const formRef = useScrollToError(message);
  const { errors, formProps } = useFieldErrors(null, {
    name: "Enter your name.",
    email: "Enter your email.",
    password: "Enter your password.",
  });
  const [sent, setSent] = useState("");
  const onToken = useCallback((value: string) => setToken(value), []);
  const router = useRouter();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const fetchOptions = { headers: { "x-captcha-response": token } };
    setBusy(true);
    setMessage("");
    if (mode === "signup") {
      const { error } = await authClient.signUp.email({
        name: String(form.get("name") ?? "").trim(),
        email,
        password,
        callbackURL: "/org/apply",
        fetchOptions,
      });
      if (!error) {
        setSent(email);
        return;
      }
      setMessage(
        error.status === 422 || error.code === "USER_ALREADY_EXISTS"
          ? "An account with this email already exists. Sign in instead."
          : error.code === "PASSWORD_TOO_SHORT"
            ? "Use at least 10 characters for the password."
            : error.status === 429
              ? "Too many attempts. Wait a few minutes and try again."
              : "Could not create the account. Check the details and try again.",
      );
    } else {
      const { data, error } = await authClient.signIn.email({
        email,
        password,
        fetchOptions,
      });
      if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
        // Only admin accounts have two-factor; the admin login asks for the code.
        router.push("/admin/login");
        return;
      }
      if (!error) {
        router.replace("/org");
        router.refresh();
        return;
      }
      setMessage(
        error.status === 403
          ? "Verify your email first: we just sent you a new link."
          : error.status === 429
            ? "Too many attempts. Wait a few minutes and try again."
            : "That email and password don't match.",
      );
    }
    // A Turnstile token works once, so get a fresh one.
    setAttempt((n) => n + 1);
    setBusy(false);
  }

  if (sent) return <CheckInbox email={sent} />;

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      {...formProps}
      className="flex flex-col gap-4"
    >
      {mode === "signup" && (
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Your name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            maxLength={120}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name && "name-error"}
          />
          {errors.name && (
            <p id="name-error" className="text-xs text-destructive">
              {errors.name}
            </p>
          )}
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email && "email-error"}
        />
        {errors.email && (
          <p id="email-error" className="text-xs text-destructive">
            {errors.email}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">Password</Label>
          {mode === "login" && (
            <Link
              href="/org/forgot-password"
              className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              Forgot password?
            </Link>
          )}
        </div>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          minLength={mode === "signup" ? 10 : undefined}
          required
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password && "password-error"}
        />
        {errors.password && (
          <p id="password-error" className="text-xs text-destructive">
            {errors.password}
          </p>
        )}
        {mode === "signup" && !errors.password && (
          <p className="text-xs text-muted-foreground">
            At least 10 characters.
          </p>
        )}
      </div>
      <Turnstile key={attempt} onToken={onToken} />
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy || !token}>
        {busy
          ? "Please wait..."
          : mode === "signup"
            ? "Create account"
            : "Sign in"}
      </Button>
    </form>
  );
}

const WAIT_SECONDS = 60;

/** After sign-up: the link went out, with a way to send it again. */
function CheckInbox({ email }: { email: string }) {
  const [wait, setWait] = useState(WAIT_SECONDS);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend() {
    setBusy(true);
    setNote("");
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: "/org/apply",
    });
    setBusy(false);
    setWait(WAIT_SECONDS);
    setNote(
      !error
        ? "Sent again. It can take a minute to arrive."
        : error.status === 429
          ? "Too many emails sent to this address. Try again in an hour."
          : "Could not send the email. Try again in a moment.",
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="text-sm">
        Check your inbox: we sent a link to verify <strong>{email}</strong>.
        Open it to continue with your organization&apos;s application.
      </p>
      <p className="text-sm text-muted-foreground">
        Not there? Look in your spam folder, or send it again.
      </p>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={busy || wait > 0}
        onClick={resend}
      >
        {busy
          ? "Sending..."
          : wait > 0
            ? `Resend email (${wait}s)`
            : "Resend email"}
      </Button>
      {note && (
        <p aria-live="polite" className="text-sm">
          {note}
        </p>
      )}
    </div>
  );
}
