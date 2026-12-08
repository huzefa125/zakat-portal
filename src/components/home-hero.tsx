import Image from "next/image";
import type { CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { AnimatedWords, wordsDelay } from "./animated-words";

/**
 * Full-screen photo hero. It slides up under the see-through navbar (-mt-20).
 * The photo's mosque sits at its left edge, so it is mirrored for left-to-right
 * pages to keep the mosque clear of the text.
 *
 * Layout: a dark green vignette over the photo, a large headline
 * whose words blur in one by one, a short intro, and two pill buttons.
 */
export function HomeHero() {
  const t = useTranslations("Home");
  const introDelay = wordsDelay(t("heading"));

  return (
    <section className="bg-emerald-deep relative isolate -mt-20 flex min-h-[min(100svh,62rem)] items-center overflow-hidden text-white">
      {/* The zoom sits on a wrapper: the image's own scale does the mirroring. */}
      <div className="hero-zoom absolute inset-0 -z-20">
        <Image
          src="/images/hero-mosque.jpg"
          alt=""
          fill
          preload
          sizes="100vw"
          className="object-cover object-[30%_60%] ltr:-scale-x-100"
        />
      </div>
      {/* Clear in the middle, deep green at the edges. */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(50%_50%_at_50%_50%,transparent_0%,var(--color-emerald-deep)_100%)] opacity-90"
      />
      {/* Extra shade on the text side and under the navbar. */}
      <div
        aria-hidden="true"
        className="from-emerald-deep/70 absolute inset-0 -z-10 bg-linear-to-r via-transparent to-transparent rtl:bg-linear-to-l"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-40 bg-linear-to-b from-black/40 to-transparent"
      />

      <div className="container-page pt-36 pb-20 sm:pt-44 lg:pb-24">
        <h1 className="max-w-4xl text-[2.75rem] leading-[1.05] font-medium! text-balance sm:text-6xl lg:text-[4.8rem] rtl:leading-normal">
          <AnimatedWords text={t("heading")} />
        </h1>

        <p
          className="hero-rise mt-6 max-w-lg text-lg text-white/80 sm:text-xl"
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
    </section>
  );
}
