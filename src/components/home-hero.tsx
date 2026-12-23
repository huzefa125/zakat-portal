import Image from "next/image";
import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AnimatedWords, wordsDelay } from "./animated-words";
import { FeatureIcon } from "./feature-icon";

/**
 * The home hero on deep green, sliding up under the see-through navbar
 * (-mt-20). Text on one side: a small trust pill, a headline whose words
 * blur in one by one, the intro and two buttons. On the other side the
 * family illustration on a cream card, with a badge floating on it.
 */
export function HomeHero() {
  const t = useTranslations("Home");
  const features = useTranslations("Home.features");
  const introDelay = wordsDelay(t("heading"));

  return (
    <section className="bg-emerald-deep relative isolate -mt-20 overflow-hidden text-white">
      {/* A soft gold glow behind the illustration. */}
      <div
        aria-hidden="true"
        className="bg-gold/15 absolute -end-40 top-1/3 -z-10 size-[36rem] rounded-full blur-3xl"
      />

      <div className="container-page grid items-center gap-12 pt-28 pb-14 sm:pt-36 lg:min-h-[min(100svh,56rem)] lg:grid-cols-[1.1fr_1fr] lg:gap-14 lg:pt-28 lg:pb-12">
        <div>
          <span className="hero-rise text-gold-soft inline-flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 text-sm">
            <FeatureIcon name="secure" plain className="size-4" />
            {features("secure.title")}
          </span>

          <h1 className="mt-6 max-w-2xl text-[2.6rem] leading-[1.08] font-medium! text-balance sm:text-6xl lg:text-[3.4rem] xl:text-[4rem] rtl:leading-normal">
            <AnimatedWords text={t("heading")} />
          </h1>

          <p
            className="hero-rise mt-6 max-w-lg text-lg text-white/75 sm:text-xl"
            style={{ "--delay": `${introDelay}ms` } as CSSProperties}
          >
            {t("intro")}
          </p>

          <div
            className="hero-rise mt-10 flex flex-wrap gap-4"
            style={{ "--delay": `${introDelay + 200}ms` } as CSSProperties}
          >
            <Link
              href="/donate"
              className="btn-primary btn-on-dark px-8 py-4 text-base sm:px-10 sm:py-5"
            >
              {t("donate")}
            </Link>
            <Link
              href="/calculator"
              className="btn-light px-8 py-4 text-base sm:px-10 sm:py-5"
            >
              {t("calculate")}
            </Link>
          </div>
        </div>

        <div
          className="hero-rise relative mx-auto w-full max-w-md lg:me-0 lg:max-w-[min(100%,calc(100svh-11rem),34rem)]"
          style={{ "--delay": "150ms" } as CSSProperties}
        >
          <div className="bg-canvas relative aspect-square overflow-hidden">
            <Image
              src="/images/illustrations/hero-family.webp"
              alt=""
              fill
              preload
              sizes="(min-width: 1024px) 40vw, 90vw"
              className="object-cover mix-blend-multiply"
            />
          </div>

          <span className="text-emerald-deep absolute -start-3 bottom-8 flex items-center gap-2.5 bg-white px-4 py-3 text-sm font-medium shadow-[0_18px_36px_-18px_rgb(0_0_0/0.5)] sm:-start-8">
            <span className="bg-lime text-emerald-deep flex size-8 items-center justify-center">
              <FeatureIcon name="receipt" plain className="size-4" />
            </span>
            {features("receipt.title")}
          </span>
        </div>
      </div>
    </section>
  );
}
