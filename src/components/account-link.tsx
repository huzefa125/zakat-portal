"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

export function AccountLink() {
  const t = useTranslations("Nav");
  const { data: session } = authClient.useSession();
  const router = useRouter();

  if (!session) return <Link href="/login">{t("login")}</Link>;
  return (
    <button
      className="hover:text-brand-600 cursor-pointer uppercase"
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
      }}
    >
      {t("logout")}
    </button>
  );
}
