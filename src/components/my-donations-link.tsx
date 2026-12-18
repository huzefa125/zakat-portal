"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

/** On the thank-you page: shown only to a signed-in donor. */
export function MyDonationsLink() {
  const t = useTranslations("Donate");
  const { data: session } = authClient.useSession();
  if (!session) return null;
  return (
    <Link href="/my-donations" className="btn-secondary">
      {t("seeAllGifts")}
    </Link>
  );
}
