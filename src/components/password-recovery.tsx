"use client";

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useScrollToError } from "@/components/use-scroll-to-error";
import { authClient } from "@/lib/auth-client";
import { authMessage, CAPTCHA } from "@/lib/auth-problem";

/** "/admin" or "/org": where the links and the finished reset lead. */
type Area = "/admin" | "/org";

/** Asks for a link to set a new password. */
export function ForgotPasswordForm({ area }: { area: Area }) {
  const [token, setToken] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sentTo, setSentTo] = useState("");
  const formRef = useScrollToError(message);
  const onToken = useCallback((value: string) => setToken(value), []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token) return setMessage(CAPTCHA);
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    setBusy(true);
    setMessage("");
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: `${area}/reset-password`,
      fetchOptions: { headers: { "x-captcha-response": token } },
    });
    setBusy(false);
    if (!error) {
      setSentTo(email);
      return;
    }
    setMessage(authMessage(error, "Something went wrong. Try again."));
    setAttempt((n) => n + 1);
  }

  if (sentTo) {
    return (
      <div role="status" className="flex flex-col gap-3 text-sm">
        <p>
          If there is an account for <strong>{sentTo}</strong>, we have sent it
          a link to set a new password. The link works for one hour.
        </p>
        <p className="text-muted-foreground">
          Nothing in your inbox? Check the spam folder.
        </p>
        <Link href={`${area}/login`} className="font-medium underline">
          Back to sign in
        </Link>
      </div>
    );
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
      <Turnstile key={attempt} onToken={onToken} />
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Sending..." : "Send reset link"}
      </Button>
    </form>
  );
}

/**
 * Sets the new password from the emailed link. `token` comes from the link;
 * `broken` is true when it is missing or Better Auth refused it.
 */
export function ResetPasswordForm({
  area,
  token,
  broken,
}: {
  area: Area;
  token: string;
  broken: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const formRef = useScrollToError(message);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 10) {
      setMessage("Use at least 10 characters.");
      return;
    }
    if (password !== String(form.get("confirm") ?? "")) {
      setMessage("The two passwords don't match.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await authClient.resetPassword({
      newPassword: password,
      token,
    });
    setBusy(false);
    if (error) {
      setMessage(
        error.status === 400
          ? "This link has expired or was already used. Ask for a new one."
          : authMessage(error, "Something went wrong. Try again."),
      );
      return;
    }
    setDone(true);
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col gap-3 text-sm">
        <p>Your password is set. You can sign in with it now.</p>
        <Button asChild className="w-full">
          <Link href={`${area}/login`}>Sign in</Link>
        </Button>
      </div>
    );
  }

  if (broken) {
    return (
      <div role="alert" className="flex flex-col gap-3 text-sm">
        <p>This link has expired or was already used.</p>
        <Button asChild className="w-full">
          <Link href={`${area}/forgot-password`}>Get a new link</Link>
        </Button>
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">New password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
        />
        <p className="text-xs text-muted-foreground">At least 10 characters.</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="confirm">Type it again</Label>
        <Input
          id="confirm"
          data-missing="Type the new password again."
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
        />
      </div>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Saving..." : "Set password"}
      </Button>
    </form>
  );
}
