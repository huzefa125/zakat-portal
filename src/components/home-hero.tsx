import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FeatureIcon } from "./feature-icon";
import { ArrowDot } from "./folder";

/**
 * Full-screen photo hero. It slides up under the see-through navbar (-mt-20).
 * The photo's mosque sits at its left edge, so it is mirrored for left-to-right
 * pages to keep the mosque clear of the text.
 */
export function HomeHero() {
  const t = useTranslations("Home");
  return (
    <section className="bg-emerald-deep relative isolate -mt-20 flex min-h-[min(100svh,62rem)] items-center overflow-hidden text-white">
      <Image
        src="/images/hero-mosque.jpg"
        alt=""
        fill
        preload
        sizes="100vw"
        className="-z-20 object-cover object-[30%_60%] ltr:-scale-x-100"
      />
      {/* Darkens behind the text, and at the top for the navbar. */}
      <div
        aria-hidden="true"
        className="from-emerald-deep/95 via-emerald-deep/60 absolute inset-0 -z-10 bg-linear-to-r to-transparent rtl:bg-linear-to-l"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 -z-10 h-40 bg-linear-to-b from-black/40 to-transparent"
      />

      <div className="container-page pt-32 pb-20 sm:pt-36 lg:pb-28">
        <div className="max-w-2xl">
          <h1 className="text-4xl leading-[1.08] text-balance sm:text-6xl 2xl:text-7xl rtl:leading-normal">
            {t("heading")}
          </h1>
          <p className="mt-6 max-w-xl text-lg text-white/80 sm:text-xl">
            {t("intro")}
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              href="/donate"
              className="bg-gold text-emerald-deep hover:bg-gold-soft focus-visible:outline-gold-soft flex items-center gap-3 rounded-full py-1.5 ps-6 pe-1.5 font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("donate")}
              <ArrowDot className="bg-emerald-deep text-gold size-10" />
            </Link>
            <Link
              href="/calculator"
              className="flex items-center rounded-full border border-white/40 px-6 py-3 font-medium backdrop-blur-sm transition hover:border-white hover:bg-white/10"
            >
              {t("calculate")}
            </Link>
          </div>
          <ul className="mt-14 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/15 pt-6 text-sm text-white/80">
            {(["secure", "receipt", "languages"] as const).map((key) => (
              <li key={key} className="flex items-center gap-2">
                <span className="text-gold-soft">
                  <FeatureIcon name={key} plain />
                </span>
                {t(`features.${key}.title`)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
