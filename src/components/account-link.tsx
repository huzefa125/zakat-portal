"use client";

import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";

/** Navbar style: a quiet text button that reads on white and over the hero. */
const pill =
  "flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-none px-3 text-sm font-medium transition hover:bg-black/5 group-data-over/nav:hover:bg-white/10";

function PersonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-4 fill-none stroke-current"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
    </svg>
  );
}

/** `asPill` draws it as a bordered button for the navbar. */
export function AccountLink({ asPill = false }: { asPill?: boolean }) {
  const t = useTranslations("Nav");
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const plain = "cursor-pointer text-black/70 hover:text-black";

  if (!session)
    return (
      <Link href="/login" className={asPill ? pill : plain}>
        {asPill && <PersonIcon />}
        {t("login")}
      </Link>
    );
  return (
    <button
      className={asPill ? pill : plain}
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
      }}
    >
      {asPill && <PersonIcon />}
      {t("logout")}
    </button>
  );
}
