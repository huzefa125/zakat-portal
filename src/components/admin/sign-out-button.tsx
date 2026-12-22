"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { SIGN_OUT_FAILED } from "@/lib/auth-problem";

export function SignOutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const { error } = await authClient.signOut();
        if (error) {
          setBusy(false);
          window.alert(SIGN_OUT_FAILED);
          return;
        }
        router.replace("/admin/login");
        router.refresh();
      }}
    >
      {busy ? "Signing out..." : "Sign out"}
    </Button>
  );
}
