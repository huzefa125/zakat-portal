import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FeatureIcon } from "./feature-icon";
import { ArrowDot } from "./folder";

/** One line with a word set on a lime speech bubble. */
export function Statement() {
  const t = useTranslations("Home.statement");
  return (
    <section className="container-page py-16 text-center sm:py-24">
      <h2 className="mx-auto max-w-3xl text-4xl leading-tight sm:text-5xl rtl:leading-normal">
        {t("before")}{" "}
        <mark className="bg-lime text-ink inline-block rounded-2xl rounded-es-sm px-3 py-0.5">
          {t("highlight")}
        </mark>{" "}
        {t("after")}
      </h2>
    </section>
  );
}

const benefits = ["secure", "receipt", "guest", "languages"] as const;

/** Rows of promise: what it is on one side, the aim in a big card. */
export function Benefits() {
  const t = useTranslations("Home.benefits");
  const features = useTranslations("Home.features");
  return (
    <section className="container-page py-16">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <span className="rounded-full bg-black/[0.05] px-3.5 py-1.5 text-xs">
          {t("tag")}
        </span>
        <h2 className="text-3xl sm:text-5xl">{t("title")}</h2>
        <Link
          href="/campaigns"
          className="flex items-center gap-1.5 text-xs text-black/60 hover:text-black"
        >
          {t("explore")}
          <span aria-hidden="true" className="rtl:-scale-x-100">
            ↗
          </span>
        </Link>
      </div>
      <ul className="flex flex-col gap-4">
        {benefits.map((key) => (
          <li
            key={key}
            className="grid items-stretch gap-4 rounded-[2rem] border border-black/[0.07] bg-white p-3 md:grid-cols-2"
          >
            <div className="flex items-start gap-5 p-4 sm:p-6">
              <FeatureIcon name={key} />
              <div className="flex flex-col items-start gap-2">
                <span className="rounded-full border border-black/10 px-2.5 py-0.5 text-[11px] text-black/60">
                  {t(`items.${key}.label`)}
                </span>
                <p className="text-sm text-black/70">
                  {features(`${key}.text`)}
                </p>
              </div>
            </div>
            <div className="bg-cream flex flex-col items-center justify-center rounded-3xl px-6 py-8 text-center">
              <p className="text-xs text-black/50">{t("lead")}</p>
              <p className="mt-1 text-2xl">{t(`items.${key}.aim`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Large words scrolling past, fading out towards both edges. */
export function WordStrip() {
  const t = useTranslations("Home");
  const words = t("words").split("|");
  const run = (
    <span className="flex shrink-0 items-center gap-8 pe-8">
      {[...words, ...words].map((word, i) => (
        <span key={i} className="flex items-center gap-8">
          {word}
          <span aria-hidden="true" className="text-gold">
            →
          </span>
        </span>
      ))}
    </span>
  );
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden border-y border-black/5 py-6 [mask-image:linear-gradient(90deg,transparent,#000_25%,#000_75%,transparent)]"
    >
      <div
        dir="ltr"
        className="motion-safe:animate-marquee flex w-max text-3xl tracking-wide whitespace-nowrap uppercase sm:text-4xl"
      >
        {run}
        {run}
      </div>
    </div>
  );
}

/**
 * Last call to give: a two-part card, the message and actions on green
 * beside one large photo that fades into the green where they meet.
 */
export function ClosingBanner() {
  const t = useTranslations("Home.closing");
  const home = useTranslations("Home");
  return (
    <section className="container-page py-16 sm:py-24">
      <div className="bg-emerald grid overflow-hidden rounded-[2rem] text-white lg:grid-cols-2">
        <div className="flex flex-col justify-center px-7 py-12 sm:px-12 sm:py-16 lg:py-20 xl:px-16">
          <h2 className="text-4xl leading-tight text-balance sm:text-5xl rtl:leading-normal">
            {t("title")}
          </h2>
          <p className="mt-5 max-w-md text-lg text-white/75">{t("text")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              href="/donate"
              className="bg-gold text-emerald-deep hover:bg-gold-soft focus-visible:outline-gold-soft flex items-center gap-3 rounded-full py-1.5 ps-6 pe-1.5 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("action")}
              <ArrowDot className="bg-emerald-deep text-gold size-10" />
            </Link>
            <Link
              href="/calculator"
              className="flex items-center rounded-full border border-white/30 px-6 py-3 font-medium transition hover:border-white hover:bg-white/10"
            >
              {home("calculate")}
            </Link>
          </div>
          <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/15 pt-6 text-sm text-white/75">
            {(["secure", "receipt"] as const).map((key) => (
              <li key={key} className="flex items-center gap-2">
                <span className="text-gold-soft">
                  <FeatureIcon name={key} plain />
                </span>
                {home(`features.${key}.title`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="relative min-h-72 sm:min-h-96">
          <Image
            src="/images/children.jpg"
            alt=""
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
          {/* Blends the photo into the green panel beside (or above) it. */}
          <div
            aria-hidden="true"
            className="from-emerald absolute inset-0 bg-linear-to-b to-transparent to-30% lg:bg-linear-to-r lg:to-40% rtl:lg:bg-linear-to-l"
          />
        </div>
      </div>
    </section>
  );
}
