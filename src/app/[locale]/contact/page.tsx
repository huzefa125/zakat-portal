import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Calculator, MessageCircleQuestion, Receipt } from "lucide-react";
import { ContactForm } from "@/components/contact-form";
import { ArrowDot } from "@/components/folder";
import { PageHeader } from "@/components/page-header";
import { Link } from "@/i18n/navigation";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Contact");
  const meta = await getTranslations("Meta");
  return { title: `${t("heading")} | ${meta("title")}` };
}

export default async function ContactPage() {
  const t = await getTranslations("Contact");

  // Quick answers before writing to us. A row with a link opens a page.
  const help = [
    {
      key: "faq",
      icon: MessageCircleQuestion,
      tile: "bg-lime",
      title: t("faqTitle"),
      text: t("faqText"),
      href: { pathname: "/", hash: "faq" } as const,
    },
    {
      key: "calc",
      icon: Calculator,
      tile: "bg-gold-soft",
      title: t("calcTitle"),
      href: "/calculator" as const,
    },
    {
      key: "receipt",
      icon: Receipt,
      tile: "bg-stone",
      title: t("receiptTitle"),
      text: t("receiptText"),
    },
  ];

  return (
    <main>
      <PageHeader kicker={t("tag")} title={t("heading")} intro={t("intro")} />

      <div className="container-page grid items-start gap-6 pt-10 pb-20 lg:grid-cols-[1fr_1.35fr]">
        <aside className="bg-emerald-deep relative isolate overflow-hidden p-7 text-white sm:p-8 lg:sticky lg:top-28">
          {/* A soft gold glow in the corner. */}
          <div
            aria-hidden="true"
            className="bg-gold/20 absolute -end-24 -top-24 -z-10 size-72 rounded-full blur-3xl"
          />
          <h2 className="text-2xl">{t("helpTitle")}</h2>
          <ul className="mt-6 flex flex-col divide-y divide-white/10">
            {help.map(({ key, icon: Icon, tile, title, text, href }) => {
              const body = (
                <>
                  <span
                    aria-hidden="true"
                    className={`text-emerald-deep flex size-11 shrink-0 items-center justify-center ${tile}`}
                  >
                    <Icon className="size-5" strokeWidth={1.75} />
                  </span>
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="text-lg leading-snug font-medium">
                      {title}
                    </span>
                    {text && (
                      <span className="text-sm text-white/65">{text}</span>
                    )}
                  </span>
                  {href && (
                    <ArrowDot className="bg-gold text-emerald-deep transition group-hover:scale-110" />
                  )}
                </>
              );
              return (
                <li key={key}>
                  {href ? (
                    <Link
                      href={href}
                      className="group -mx-3 flex items-center gap-4 px-3 py-5 transition hover:bg-white/5"
                    >
                      {body}
                    </Link>
                  ) : (
                    <div className="flex items-start gap-4 py-5">{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </aside>

        <div className="border-emerald-deep border-t-4 bg-white p-6 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.35)] ring-1 ring-black/[0.06] sm:p-10">
          <h2 className="text-3xl">{t("formTitle")}</h2>
          <p className="mt-2 mb-7 text-sm text-black/55">{t("formIntro")}</p>
          <ContactForm />
        </div>
      </div>
    </main>
  );
}
