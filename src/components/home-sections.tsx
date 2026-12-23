import Image from "next/image";
import NextLink from "next/link";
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
        <mark className="bg-lime text-ink inline-block rounded-none px-3 py-0.5">
          {t("highlight")}
        </mark>{" "}
        {t("after")}
      </h2>
    </section>
  );
}

// Each promise: its illustration, panel colour and place in the grid.
const benefits = [
  {
    key: "secure",
    image: "promise-secure",
    tone: "bg-lime",
    place: "sm:col-span-2 lg:flex-row",
  },
  {
    key: "receipt",
    image: "promise-receipt",
    tone: "bg-stone",
    place: "lg:row-span-2",
  },
  { key: "guest", image: "promise-quick", tone: "bg-canvas", place: "" },
  { key: "languages", image: "promise-languages", tone: "bg-cream", place: "" },
] as const;

/**
 * Four promises as a grid of illustrated panels in the brand's light
 * colours: one wide, one tall, two small. Each illustration is multiplied
 * onto its panel, so its cream background disappears into the colour.
 */
export function Benefits() {
  const t = useTranslations("Home.benefits");
  const features = useTranslations("Home.features");
  return (
    <section className="container-page py-20 sm:py-24">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="text-leaf text-xs font-semibold tracking-[0.2em] uppercase">
            {t("tag")}
          </span>
          <h2 className="mt-3 text-4xl leading-tight text-balance sm:text-5xl rtl:leading-normal">
            {t("title")}
          </h2>
        </div>
        <Link
          href="/campaigns"
          className="group text-emerald-deep inline-flex items-center gap-3 font-medium"
        >
          {t("explore")}
          <ArrowDot className="bg-emerald-deep group-hover:bg-gold group-hover:text-emerald-deep text-white transition" />
        </Link>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {benefits.map(({ key, image, tone, place }, index) => (
          <li
            key={key}
            className={`group flex flex-col overflow-hidden ${tone} ${place}`}
          >
            <div
              className={`relative min-h-56 flex-1 ${key === "secure" ? "lg:order-last lg:min-h-80 lg:w-1/2 lg:flex-none" : ""} ${key === "receipt" ? "lg:min-h-96" : ""}`}
            >
              <Image
                src={`/images/illustrations/${image}.webp`}
                alt=""
                fill
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                className="object-contain p-4 mix-blend-multiply transition duration-500 group-hover:scale-105"
              />
            </div>
            <div
              className={`flex flex-col p-6 sm:p-7 ${key === "secure" ? "lg:w-1/2 lg:justify-center lg:p-10" : ""}`}
            >
              <span className="text-emerald-deep/70 flex items-center gap-2.5 text-xs font-semibold tracking-[0.18em] uppercase">
                <span dir="ltr" className="tabular-nums">
                  0{index + 1}
                </span>
                <span className="h-px w-6 bg-current opacity-50" />
                {t(`items.${key}.label`)}
              </span>
              <h3
                className={`mt-3 leading-tight text-balance rtl:leading-normal ${key === "secure" ? "text-3xl sm:text-4xl" : "text-2xl"}`}
              >
                {t(`items.${key}.aim`)}
              </h3>
              <p className="text-ink/70 mt-2 max-w-sm text-sm leading-relaxed sm:text-base">
                {features(`${key}.text`)}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Last call to give: a two-part card, the message and actions on green
 * beside the calculator illustration on lime.
 */
export function ClosingBanner() {
  const t = useTranslations("Home.closing");
  const home = useTranslations("Home");
  return (
    <section className="container-page py-16 sm:py-24">
      <div className="bg-emerald grid overflow-hidden rounded-none text-white lg:grid-cols-2">
        <div className="flex flex-col justify-center px-7 py-12 sm:px-12 sm:py-16 lg:py-20 xl:px-16">
          <h2 className="text-4xl leading-tight text-balance sm:text-5xl rtl:leading-normal">
            {t("title")}
          </h2>
          <p className="mt-5 max-w-md text-lg text-white/75">{t("text")}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link
              href="/donate"
              className="btn-primary btn-on-dark px-8 py-4 text-base"
            >
              {t("action")}
            </Link>
            <Link href="/calculator" className="btn-light px-8 py-4 text-base">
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
        {/* The calculator illustration, multiplied onto lime so its cream
            background takes the panel colour. */}
        <div className="bg-lime relative min-h-72 sm:min-h-96">
          <Image
            src="/images/illustrations/calculator.webp"
            alt=""
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-contain p-6 mix-blend-multiply sm:p-10"
          />
        </div>
      </div>
    </section>
  );
}

/** Invites charities to register on the organization portal. */
export function OrgInvite() {
  const t = useTranslations("Home.orgs");
  return (
    <section className="container-page py-16">
      <div className="bg-canvas grid items-center gap-6 overflow-hidden lg:grid-cols-2 lg:gap-12">
        <div className="relative aspect-square w-full max-lg:mx-auto max-lg:max-w-md">
          <Image
            src="/images/illustrations/charity-team.webp"
            alt=""
            fill
            sizes="(min-width: 1024px) 45vw, 90vw"
            className="object-cover mix-blend-multiply"
          />
        </div>
        <div className="px-7 pb-12 sm:px-12 lg:py-12 lg:ps-0">
          <h2 className="text-3xl leading-tight text-balance sm:text-4xl rtl:leading-normal">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-md text-black/65">{t("text")}</p>
          <ol className="mt-8 flex flex-col gap-3">
            {(["s1", "s2", "s3"] as const).map((key, i) => (
              <li key={key} className="flex items-center gap-4">
                <span className="bg-emerald-deep text-gold-soft flex size-8 shrink-0 items-center justify-center text-sm font-semibold">
                  {i + 1}
                </span>
                <span>{t(`steps.${key}`)}</span>
              </li>
            ))}
          </ol>
          {/* The organization portal has no language prefix. */}
          <div className="mt-9 flex flex-wrap gap-3">
            <NextLink href="/org/signup" className="btn-primary px-7 py-3.5">
              {t("register")}
            </NextLink>
            <NextLink href="/org/login" className="btn-secondary px-7 py-3.5">
              {t("login")}
            </NextLink>
          </div>
        </div>
      </div>
    </section>
  );
}
