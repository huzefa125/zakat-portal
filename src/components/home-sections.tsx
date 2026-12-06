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
          <span aria-hidden="true" className="text-black/25">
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

const bannerPhotos = [
  ["/images/children.jpg", "h-44"],
  ["/images/meal.jpg", "h-32"],
  ["/images/girl-gift.jpg", "h-52"],
  ["/images/kids-play.jpg", "h-40"],
  ["/images/mosque.jpg", "h-48"],
] as const;

/** Last call to give, with a row of photos rising from the bottom edge. */
export function ClosingBanner() {
  const t = useTranslations("Home.closing");
  const features = useTranslations("Home.features");
  return (
    <section className="container-page py-16">
      <div className="bg-cream overflow-hidden rounded-[2rem] px-6 pt-12 sm:px-12">
        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:items-start">
          <h2 className="text-4xl leading-tight sm:text-5xl rtl:leading-normal">
            {t("title")}
          </h2>
          <div className="flex flex-col items-start gap-4">
            <p className="text-sm text-black/60">{t("text")}</p>
            <Link
              href="/donate"
              className="bg-ink flex items-center gap-3 rounded-full py-1.5 ps-5 pe-1.5 text-sm text-white transition hover:bg-black"
            >
              {t("action")}
              <ArrowDot className="text-ink size-8 bg-white" />
            </Link>
          </div>
        </div>
        <div className="mt-12 grid grid-cols-3 items-end gap-3 sm:grid-cols-5">
          {bannerPhotos.map(([src, height], index) => (
            <div
              key={src}
              className={`relative overflow-hidden rounded-t-3xl ${height} ${index > 2 ? "max-sm:hidden" : ""}`}
            >
              {index === 1 && (
                <span className="absolute inset-x-2 top-2 z-10 flex items-center gap-2 rounded-xl bg-white/90 px-2.5 py-1.5 text-[11px] backdrop-blur">
                  <span className="bg-ink size-2 shrink-0 rounded-full" />
                  {features("secure.title")}
                </span>
              )}
              <Image
                src={src}
                alt=""
                fill
                sizes="(min-width: 640px) 220px, 33vw"
                className="object-cover"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
