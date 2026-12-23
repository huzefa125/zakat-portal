import { ChevronDown, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const faqs = ["what", "who", "login", "safe", "receipt", "fee"] as const;

/**
 * Frequently asked questions, as a plain accordion in the shadcn style:
 * the heading and a contact card on one side, the questions in one bordered
 * card with hairlines between them on the other. One answer opens at a time.
 */
export function FaqSection() {
  const t = useTranslations("Home");
  const nav = useTranslations("Nav");
  return (
    <section id="faq" className="scroll-mt-24 bg-white py-20 sm:py-24">
      <div className="container-page grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
          <span className="text-leaf text-xs font-semibold tracking-[0.2em] uppercase">
            FAQ
          </span>
          <h2 className="text-4xl leading-[1.1] text-balance sm:text-5xl rtl:leading-normal">
            {t("faqTitle")}
          </h2>
          <p className="max-w-md text-black/60">{t("faqIntro")}</p>

          <div className="mt-4 flex flex-col gap-4 rounded-xl border border-black/10 bg-white p-5 shadow-sm max-lg:hidden">
            <span className="bg-emerald-deep/[0.07] text-emerald-deep flex size-10 items-center justify-center rounded-full">
              <MessageCircle aria-hidden className="size-5" />
            </span>
            <p className="font-medium">{t("faqMore")}</p>
            <Link
              href="/contact"
              className="bg-emerald-deep hover:bg-emerald flex h-10 items-center justify-center rounded-lg text-sm font-medium text-white transition"
            >
              {nav("contact")}
            </Link>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="divide-y divide-black/10 rounded-xl border border-black/10 bg-white px-5 shadow-sm sm:px-6">
            {faqs.map((key) => (
              <details key={key} name="faq" className="group">
                <summary className="hover:text-emerald-deep flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-start font-medium transition [&::-webkit-details-marker]:hidden">
                  {t(`faq.${key}.q`)}
                  <ChevronDown
                    aria-hidden
                    className="size-5 shrink-0 text-black/45 transition-transform duration-200 group-open:rotate-180"
                  />
                </summary>
                <p className="pe-8 pb-5 text-sm leading-relaxed text-black/60">
                  {t(`faq.${key}.a`)}
                </p>
              </details>
            ))}
          </div>

          {/* On phones the contact card sits under the questions. */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-black/10 p-5 lg:hidden">
            <p className="font-medium">{t("faqMore")}</p>
            <Link
              href="/contact"
              className="bg-emerald-deep hover:bg-emerald flex h-10 items-center rounded-lg px-5 text-sm font-medium text-white transition"
            >
              {nav("contact")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
