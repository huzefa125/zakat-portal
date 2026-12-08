import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ContactForm } from "@/components/contact-form";
import { AnimatedWords } from "@/components/animated-words";
import { ArrowDot, Folder } from "@/components/folder";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contact");
  const meta = await getTranslations("Meta");
  return { title: `${t("heading")} | ${meta("title")}` };
}

export default async function ContactPage() {
  const t = await getTranslations("Contact");

  return (
    <main className="relative isolate overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-lime/25 absolute start-1/2 top-0 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
      />
      <div className="container-page flex flex-col items-center pt-12 pb-10 text-center sm:pt-16">
        <span className="bg-lime/60 text-forest rounded-none px-4 py-1.5 text-xs font-medium">
          {t("tag")}
        </span>
        <h1 className="mt-5 max-w-2xl text-4xl leading-[1.1] sm:text-6xl rtl:leading-normal">
          <AnimatedWords text={t("heading")} />
        </h1>
        <p className="mt-5 max-w-md text-black/60">{t("intro")}</p>
      </div>

      <div className="container-page grid items-start gap-6 pb-20 lg:grid-cols-[1fr_1.4fr]">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Folder tone="var(--color-forest)" className="min-h-52">
            <div className="flex flex-1 flex-col gap-2 p-6 pt-3 text-white">
              <h2 className="text-2xl">{t("faqTitle")}</h2>
              <p className="text-sm text-white/75">{t("faqText")}</p>
              <Link
                href={{ pathname: "/", hash: "faq" }}
                className="mt-auto flex items-center justify-between rounded-none bg-white/10 py-1.5 ps-4 pe-1.5 text-sm transition hover:bg-white/20"
              >
                {t("faqAction")}
                <ArrowDot className="bg-lime text-ink" />
              </Link>
            </div>
          </Folder>
          <Folder tone="var(--color-lime)" className="min-h-44">
            <div className="flex flex-1 flex-col gap-2 p-6 pt-3">
              <h2 className="text-2xl">{t("receiptTitle")}</h2>
              <p className="text-sm text-black/70">{t("receiptText")}</p>
            </div>
          </Folder>
          <div className="bg-emerald-deep flex items-center gap-4 rounded-none p-5 text-white sm:col-span-2 lg:col-span-1">
            <p className="flex-1 text-xl leading-tight">{t("calcTitle")}</p>
            <Link
              href="/calculator"
              aria-label={t("calcAction")}
              className="shrink-0"
            >
              <ArrowDot className="bg-gold text-emerald-deep size-11 transition hover:bg-white" />
            </Link>
          </div>
        </div>

        <div className="rounded-none border border-black/[0.08] bg-white p-6 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.35)] sm:p-10">
          <h2 className="text-3xl">{t("formTitle")}</h2>
          <p className="mt-2 mb-7 text-sm text-black/55">{t("formIntro")}</p>
          <ContactForm />
        </div>
      </div>
    </main>
  );
}
