import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AnimatedWords } from "./animated-words";
import { AuthForm, type AuthMode } from "./auth-forms";
import { Logo } from "./logo";

/** An illustration panel on one side, the form on the other, in one large card. */
export async function AuthPage({ mode }: { mode: AuthMode }) {
  const t = await getTranslations("Auth");
  const meta = await getTranslations("Meta");
  const features = await getTranslations("Home.features");
  const tabs = ["login", "signup"] as const;

  return (
    <main className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-lime/25 absolute start-1/2 -top-24 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
      />
      <div className="container-page py-10 sm:py-14">
        <div className="grid overflow-hidden rounded-none border border-black/[0.08] bg-white p-3 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.35)] lg:grid-cols-[1fr_1.1fr]">
          {/* The illustration panel, in the home page's cream. */}
          <div className="bg-canvas flex min-h-[34rem] flex-col p-8 max-lg:hidden">
            <span className="text-forest flex items-center gap-2 self-start bg-white py-1.5 ps-1.5 pe-4 text-sm font-semibold">
              <Logo className="size-7" />
              {meta("title")}
            </span>
            <div className="relative my-6 flex-1">
              <Image
                src="/images/illustrations/promise-secure.webp"
                alt=""
                fill
                priority
                sizes="480px"
                className="object-contain mix-blend-multiply"
              />
            </div>
            <div className="flex flex-col gap-4">
              <p className="max-w-sm text-3xl leading-tight rtl:leading-normal">
                {t("panelTitle")}
              </p>
              <ul className="flex flex-wrap gap-2 text-xs">
                {(["secure", "receipt", "languages"] as const).map((key) => (
                  <li
                    key={key}
                    className="text-emerald-deep bg-white px-3 py-1.5"
                  >
                    {features(`${key}.title`)}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col px-4 py-8 sm:px-10 sm:py-10 lg:px-14">
            {(mode === "login" || mode === "signup") && (
              <nav className="bg-brand-50 mb-8 grid grid-cols-2 self-start rounded-none p-1 text-sm">
                {tabs.map((tab) => (
                  <Link
                    key={tab}
                    href={`/${tab}`}
                    aria-current={tab === mode ? "page" : undefined}
                    className="aria-[current]:bg-emerald-deep rounded-none px-5 py-2 text-center text-black/60 transition hover:text-black aria-[current]:text-white"
                  >
                    {t(tab)}
                  </Link>
                ))}
              </nav>
            )}
            <h1 className="text-4xl sm:text-5xl rtl:leading-normal">
              <AnimatedWords text={t(mode)} />
            </h1>
            <p className="mt-3 mb-8 max-w-md text-sm text-black/60">
              {t(`intro.${mode}`)}
            </p>
            <AuthForm mode={mode} />
          </div>
        </div>
      </div>
    </main>
  );
}
