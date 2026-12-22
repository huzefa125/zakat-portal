"use client";

import { ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { DropdownMenu } from "radix-ui";
import { Link, useRouter } from "@/i18n/navigation";
import { directionOf, type AppLocale } from "@/i18n/routing";
import { authClient } from "@/lib/auth-client";

/** Navbar style: a quiet text button that reads on white and over the hero. */
const pill =
  "flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-none px-3 text-sm font-medium transition hover:bg-black/5 group-data-over/nav:hover:bg-white/10";

const menuItem =
  "flex cursor-pointer items-center rounded-none px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-brand-50";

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

/**
 * Log in, or for a signed-in donor: My donations and Log out. `asPill` draws
 * it as the navbar's account menu; otherwise the two are plain links.
 */
export function AccountLink({ asPill = false }: { asPill?: boolean }) {
  const t = useTranslations("Nav");
  const problems = useTranslations("Errors");
  const { data: session } = authClient.useSession();
  const router = useRouter();
  const dir = directionOf(useLocale() as AppLocale);
  const plain = "cursor-pointer text-black/70 hover:text-black";

  async function logOut() {
    const { error } = await authClient.signOut();
    // Still signed in: never look as if it worked, on a shared computer.
    if (error) return window.alert(problems("noReply"));
    router.push("/");
  }

  if (!session)
    return (
      <Link href="/login" className={asPill ? pill : plain}>
        {asPill && <PersonIcon />}
        {t("login")}
      </Link>
    );

  if (!asPill)
    return (
      <span className="flex flex-wrap gap-x-4 gap-y-2">
        <Link href="/my-donations" className={plain}>
          {t("myDonations")}
        </Link>
        <button className={plain} onClick={logOut}>
          {t("logout")}
        </button>
      </span>
    );

  return (
    <DropdownMenu.Root modal={false} dir={dir}>
      <DropdownMenu.Trigger className={pill}>
        <PersonIcon />
        {t("account")}
        <ChevronDown className="size-4" aria-hidden />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="text-ink z-50 min-w-48 border border-black/5 bg-white p-1.5 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"
        >
          <DropdownMenu.Item asChild className={menuItem}>
            <Link href="/my-donations">{t("myDonations")}</Link>
          </DropdownMenu.Item>
          <DropdownMenu.Item className={menuItem} onSelect={logOut}>
            {t("logout")}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
