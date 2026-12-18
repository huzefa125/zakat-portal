"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

/** "By donating, you agree to our Terms and Privacy Policy", with links. */
export function LegalNotice({ kind }: { kind: "donate" | "signup" }) {
  const t = useTranslations(kind === "donate" ? "Donate" : "Auth");
  const link = (href: string) =>
    function LegalLink(chunks: ReactNode) {
      return (
        <Link
          href={href}
          className="underline underline-offset-2 hover:text-black"
        >
          {chunks}
        </Link>
      );
    };
  return (
    <p className="text-center text-xs text-balance text-black/55">
      {t.rich("agree", { terms: link("/terms"), privacy: link("/privacy") })}
    </p>
  );
}
