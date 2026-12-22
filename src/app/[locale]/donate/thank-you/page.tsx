import { getTranslations } from "next-intl/server";
import { Suspense, type CSSProperties } from "react";
import { AnimatedWords } from "@/components/animated-words";
import { MyDonationsLink } from "@/components/my-donations-link";
import { PaymentResult } from "@/components/payment-result";
import { ThankYouExtras } from "@/components/thank-you-extras";
import { Link } from "@/i18n/navigation";

const steps = ["confirm", "receipt", "work"] as const;

// Dots scattered over the panel: [position, size, colour, where it flies
// in from (towards the middle), delay]. They burst out, then float.
const confetti = [
  ["start-[12%] top-[14%]", "size-3", "bg-forest", "90px, 80px", "0.25s"],
  ["end-[18%] top-[10%]", "size-2", "bg-white", "-80px, 90px", "0.3s"],
  ["start-[22%] bottom-[22%]", "size-2", "bg-white", "70px, -70px", "0.35s"],
  ["end-[12%] bottom-[30%]", "size-4", "bg-forest/70", "-90px, -60px", "0.28s"],
  ["start-[8%] top-[48%]", "size-2.5", "bg-white/80", "110px, 0px", "0.4s"],
  ["end-[30%] top-[30%]", "size-1.5", "bg-forest", "-50px, 50px", "0.32s"],
  ["start-[34%] top-[8%]", "size-2", "bg-gold", "30px, 100px", "0.38s"],
  ["end-[8%] top-[56%]", "size-2.5", "bg-gold", "-110px, -10px", "0.45s"],
  [
    "start-[40%] bottom-[10%]",
    "size-1.5",
    "bg-forest",
    "10px, -100px",
    "0.42s",
  ],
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
        <div className="grid overflow-hidden rounded-none border border-black/[0.08] bg-white p-3 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.35)] lg:grid-cols-[1fr_1.15fr]">
          <div className="bg-lime relative flex min-h-80 flex-col items-center justify-center overflow-hidden rounded-none p-8 text-center">
            {confetti.map(([position, size, colour, from, delay]) => {
              const [dx, dy] = from.split(", ");
              return (
                <span
                  key={position}
                  aria-hidden="true"
                  className={`confetti absolute rounded-full ${position} ${size} ${colour}`}
                  style={
                    {
                      "--dx": dx,
                      "--dy": dy,
                      "--delay": delay,
                    } as CSSProperties
                  }
                />
              );
            })}
            <span className="pop-in bg-forest text-lime flex size-28 items-center justify-center rounded-full shadow-[0_20px_40px_-16px_rgb(15_61_46/0.7)]">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="draw-check size-12 fill-none stroke-current"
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
              <AnimatedWords text={t("thankYou")} />
            </h1>
            <p className="mt-3 max-w-md text-black/60">{t("thankYouBody")}</p>

            <h2 className="mt-8 text-xs tracking-wide text-black/50 uppercase">
              {t("nextTitle")}
            </h2>
            <ol className="mt-3 flex flex-col gap-3">
              {steps.map((key, index) => (
                <li
                  key={key}
                  className="hero-rise bg-cream flex items-start gap-4 rounded-none p-4"
                  style={
                    { "--delay": `${400 + index * 150}ms` } as CSSProperties
                  }
                >
                  <span className="bg-emerald-deep flex size-8 shrink-0 items-center justify-center rounded-full text-sm text-white">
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

            <Suspense fallback={null}>
              <ThankYouExtras />
            </Suspense>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/campaigns" className="btn-primary">
                {t("moreCampaigns")}
              </Link>
              <MyDonationsLink />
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
