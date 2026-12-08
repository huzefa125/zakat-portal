import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { AnimatedWords } from "./animated-words";
import { AuthForm, type AuthMode } from "./auth-forms";
import { Logo } from "./logo";

/** Photo panel on one side, the form on the other, in one large card. */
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
          <div className="relative min-h-[34rem] overflow-hidden rounded-none max-lg:hidden">
            <Image
              src="/images/children.jpg"
              alt=""
              fill
              priority
              sizes="560px"
              className="object-cover"
            />
            <div className="from-forest via-forest/40 absolute inset-0 bg-gradient-to-t to-transparent" />
            <div className="relative flex h-full flex-col p-8 text-white">
              <span className="flex items-center gap-2 self-start rounded-none bg-white/90 py-1.5 ps-1.5 pe-4 text-sm font-semibold text-forest backdrop-blur">
                <Logo className="size-7" />
                {meta("title")}
              </span>
              <div className="mt-auto flex flex-col gap-4">
                <p className="max-w-sm text-3xl leading-tight">
                  {t("panelTitle")}
                </p>
                <ul className="flex flex-wrap gap-2 text-xs">
                  {(["secure", "receipt", "languages"] as const).map((key) => (
                    <li
                      key={key}
                      className="rounded-none bg-white/15 px-3 py-1.5 backdrop-blur"
                    >
                      {features(`${key}.title`)}
                    </li>
                  ))}
                </ul>
              </div>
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
