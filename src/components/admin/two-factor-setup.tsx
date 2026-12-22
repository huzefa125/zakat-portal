"use client";

import { useScrollToError } from "@/components/use-scroll-to-error";
import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import { renderSVG } from "uqr";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";
import { authMessage } from "@/lib/auth-problem";

type Pending = { totpURI: string; backupCodes: string[] };

/**
 * Three steps: confirm the password, scan the QR code, then type one code
 * from the app. Two-factor is only switched on once that code is right, so
 * a half-finished setup never locks anyone out.
 */
export function TwoFactorSetup() {
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const formRef = useScrollToError(message);

  async function start(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(
      new FormData(event.currentTarget).get("password") ?? "",
    );
    setBusy(true);
    setMessage("");
    const { data, error } = await authClient.twoFactor.enable({
      password,
      method: "totp",
    });
    setBusy(false);
    if (error || !data || data.method !== "totp") {
      setMessage(
        authMessage(error ?? { status: 400 }, "That password is not right."),
      );
      return;
    }
    setPending({ totpURI: data.totpURI, backupCodes: data.backupCodes });
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(
      new FormData(event.currentTarget).get("code") ?? "",
    ).replace(/\s/g, "");
    setBusy(true);
    setMessage("");
    const { error } = await authClient.twoFactor.verifyTotp({ code });
    setBusy(false);
    if (error) {
      setMessage(
        authMessage(
          error,
          "That code is not right. Check the time on your phone and try again.",
        ),
      );
      return;
    }
    setDone(true);
  }

  if (done && pending) {
    return (
      <div className="flex flex-col gap-4 text-sm">
        <p className="font-medium">Two-factor sign-in is on.</p>
        <BackupCodes codes={pending.backupCodes} />
        <Button onClick={() => router.push("/admin")}>
          I have saved them. Open the admin panel
        </Button>
      </div>
    );
  }

  if (pending) {
    return (
      <form ref={formRef} onSubmit={confirm} className="flex flex-col gap-4">
        <ol className="list-decimal space-y-1 ps-5 text-sm text-muted-foreground">
          <li>
            Open an authenticator app on your phone, such as Google
            Authenticator, Microsoft Authenticator or 1Password.
          </li>
          <li>Scan this code with it.</li>
          <li>Type the 6-digit code the app shows.</li>
        </ol>
        <QrCode value={pending.totpURI} />
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer">Can&apos;t scan it?</summary>
          <p className="mt-2">Enter this key in the app instead:</p>
          <code className="mt-1 block break-all rounded bg-muted p-2 font-mono text-foreground">
            {new URL(pending.totpURI).searchParams.get("secret")}
          </code>
        </details>
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">6-digit code</Label>
          <Input
            id="code"
            name="code"
            autoComplete="one-time-code"
            inputMode="numeric"
            data-missing="Enter the 6-digit code."
            data-invalid="Enter the 6 numbers your app shows."
            pattern="[0-9 ]{6,7}"
            autoFocus
            required
          />
        </div>
        {message && (
          <p role="alert" className="text-sm text-destructive">
            {message}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "Checking..." : "Turn on two-factor sign-in"}
        </Button>
      </form>
    );
  }

  return (
    <form ref={formRef} onSubmit={start} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Confirm your password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Checking..." : "Continue"}
      </Button>
    </form>
  );
}

/** Drawn in the browser, so the secret is never sent anywhere else. */
function QrCode({ value }: { value: string }) {
  const src = useMemo(
    () =>
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        renderSVG(value, { border: 2 }),
      )}`,
    [value],
  );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt="QR code for your authenticator app"
      className="mx-auto size-48 rounded-md bg-white"
    />
  );
}

function BackupCodes({ codes }: { codes: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-muted-foreground">
        Save these backup codes somewhere safe, such as a password manager. Each
        one signs you in once if you lose your phone. They are not shown again.
      </p>
      <ul className="grid grid-cols-2 gap-1 rounded-md bg-muted p-3 font-mono text-sm">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
    </div>
  );
}
