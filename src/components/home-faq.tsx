import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const faqs = ["what", "who", "login", "safe", "receipt", "fee"] as const;

/**
 * Frequently asked questions: a centred heading over one column of square
 * cards. The open card gets a green bar on its leading edge. A contact
 * prompt closes the section.
 */
export function FaqSection() {
  const t = useTranslations("Home");
  const nav = useTranslations("Nav");
  return (
    <section id="faq" className="bg-brand-50 scroll-mt-24 py-20 sm:py-28">
      <div className="mx-auto w-full max-w-3xl px-5 sm:px-8">
        <div className="flex flex-col items-center text-center">
          <span className="text-leaf text-sm font-semibold tracking-[0.2em] uppercase">
            FAQ
          </span>
          <h2 className="text-emerald-deep mt-3 text-4xl leading-[1.1] text-balance sm:text-5xl rtl:leading-normal">
            {t("faqTitle")}
          </h2>
          <p className="mt-4 max-w-md text-black/60">{t("faqIntro")}</p>
        </div>

        <div className="mt-12 flex flex-col gap-3">
          {faqs.map((key) => (
            <details
              key={key}
              name="faq"
              className="group faq-item open:border-s-leaf border border-s-4 border-black/[0.06] border-s-transparent bg-white transition-shadow open:shadow-[0_20px_40px_-28px_rgb(8_61_41/0.5)] hover:shadow-[0_14px_30px_-24px_rgb(8_61_41/0.45)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-5 sm:px-7 [&::-webkit-details-marker]:hidden">
                <span className="text-emerald-deep text-lg font-medium sm:text-xl">
                  {t(`faq.${key}.q`)}
                </span>
                {/* A plus whose upright bar folds away into a minus. */}
                <span
                  aria-hidden="true"
                  className="bg-brand-50 text-emerald-deep group-open:bg-leaf relative flex size-10 shrink-0 items-center justify-center transition group-open:text-white"
                >
                  <span className="absolute h-0.5 w-4 bg-current" />
                  <span className="absolute h-4 w-0.5 bg-current transition group-open:rotate-90 group-open:opacity-0" />
                </span>
              </summary>
              <p className="max-w-2xl px-6 pb-6 text-black/65 sm:px-7">
                {t(`faq.${key}.a`)}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 text-center">
          <p className="text-emerald-deep text-lg font-medium">
            {t("faqMore")}
          </p>
          <Link href="/contact" className="btn-primary px-7">
            {nav("contact")}
          </Link>
        </div>
      </div>
    </section>
  );
}
