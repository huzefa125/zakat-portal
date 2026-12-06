import { getTranslations } from "next-intl/server";
import { ArrowDot } from "@/components/folder";
import { PaymentResult } from "@/components/payment-result";
import { Link } from "@/i18n/navigation";

const steps = ["confirm", "receipt", "work"] as const;

// Small dots scattered over the panel: [position, size, colour].
const confetti = [
  ["start-[12%] top-[14%]", "size-3", "bg-forest"],
  ["end-[18%] top-[10%]", "size-2", "bg-white"],
  ["start-[22%] bottom-[22%]", "size-2", "bg-white"],
  ["end-[12%] bottom-[30%]", "size-4", "bg-forest/70"],
  ["start-[8%] top-[48%]", "size-2.5", "bg-white/80"],
  ["end-[30%] top-[30%]", "size-1.5", "bg-forest"],
] as const;

export default async function ThankYouPage() {
  const t = await getTranslations("Donate");

  return (
    <main className="relative isolate overflow-hidden">
      <PaymentResult />
      <div
        aria-hidden="true"
        className="bg-lime/25 absolute start-1/2 -top-24 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
      />
      <div className="container-page py-10 sm:py-14">
        <div className="grid overflow-hidden rounded-[2rem] border border-black/[0.08] bg-white p-3 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.35)] lg:grid-cols-[1fr_1.15fr]">
          <div className="bg-lime relative flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-[1.6rem] p-8 text-center">
            {confetti.map(([position, size, colour]) => (
              <span
                key={position}
                aria-hidden="true"
                className={`absolute rounded-full ${position} ${size} ${colour}`}
              />
            ))}
            <span className="bg-forest text-lime flex size-28 items-center justify-center rounded-full shadow-[0_20px_40px_-16px_rgb(15_61_46/0.7)]">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-12 fill-none stroke-current"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m5 12.5 4.5 4.5L19 7.5" />
              </svg>
            </span>
            <p className="text-forest mt-6 text-3xl" lang="ar" dir="rtl">
              جزاك الله خيرًا
            </p>
            <p className="text-forest/70 mt-1 text-sm">{t("blessing")}</p>
          </div>

          <div className="flex flex-col px-4 py-8 sm:px-10 sm:py-10 lg:px-14">
            <h1 className="text-4xl sm:text-5xl rtl:leading-normal">
              {t("thankYou")}
            </h1>
            <p className="mt-3 max-w-md text-black/60">{t("thankYouBody")}</p>

            <h2 className="mt-8 text-xs tracking-wide text-black/50 uppercase">
              {t("nextTitle")}
            </h2>
            <ol className="mt-3 flex flex-col gap-3">
              {steps.map((key, index) => (
                <li
                  key={key}
                  className="bg-cream flex items-start gap-4 rounded-2xl p-4"
                >
                  <span className="bg-ink flex size-8 shrink-0 items-center justify-center rounded-full text-sm text-white">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-medium">{t(`next.${key}.title`)}</p>
                    <p className="text-sm text-black/60">
                      {t(`next.${key}.text`)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/campaigns"
                className="bg-ink flex items-center gap-3 rounded-full py-1.5 ps-5 pe-1.5 text-sm text-white transition hover:bg-black"
              >
                {t("moreCampaigns")}
                <ArrowDot className="text-ink size-8 bg-white" />
              </Link>
              <Link href="/" className="btn-secondary">
                {t("home")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
