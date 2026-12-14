import Image from "next/image";
import NextLink from "next/link";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { FeatureIcon } from "./feature-icon";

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

const benefits = ["secure", "receipt", "guest", "languages"] as const;

/** Rows of promise: what it is on one side, the aim in a big card. */
export function Benefits() {
  const t = useTranslations("Home.benefits");
  const features = useTranslations("Home.features");
  return (
    <section className="container-page py-16">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <span className="rounded-none bg-black/[0.05] px-3.5 py-1.5 text-xs">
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
            className="grid items-stretch gap-4 rounded-none border border-black/[0.07] bg-white p-3 md:grid-cols-2"
          >
            <div className="flex items-start gap-5 p-4 sm:p-6">
              <FeatureIcon name={key} />
              <div className="flex flex-col items-start gap-2">
                <span className="rounded-none border border-black/10 px-2.5 py-0.5 text-[11px] text-black/60">
                  {t(`items.${key}.label`)}
                </span>
                <p className="text-sm text-black/70">
                  {features(`${key}.text`)}
                </p>
              </div>
            </div>
            <div className="bg-cream flex flex-col items-center justify-center rounded-none px-6 py-8 text-center">
              <p className="text-xs text-black/50">{t("lead")}</p>
              <p className="mt-1 text-2xl">{t(`items.${key}.aim`)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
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

/** Invites charities to register on the organization portal. */
export function OrgInvite() {
  const t = useTranslations("Home.orgs");
  return (
    <section className="container-page py-16">
      <div className="bg-cream grid gap-10 rounded-none px-7 py-12 sm:px-12 sm:py-16 lg:grid-cols-2 lg:items-center">
        <div>
          <h2 className="text-3xl leading-tight text-balance sm:text-4xl rtl:leading-normal">
            {t("title")}
          </h2>
          <p className="mt-4 max-w-md text-black/65">{t("text")}</p>
          {/* The organization portal has no language prefix. */}
          <div className="mt-8 flex flex-wrap gap-3">
            <NextLink href="/org/signup" className="btn-primary px-7 py-3.5">
              {t("register")}
            </NextLink>
            <NextLink href="/org/login" className="btn-secondary px-7 py-3.5">
              {t("login")}
            </NextLink>
          </div>
        </div>
        <ol className="flex flex-col gap-4">
          {(["s1", "s2", "s3"] as const).map((key, i) => (
            <li
              key={key}
              className="flex items-center gap-4 border border-black/[0.07] bg-white px-5 py-4"
            >
              <span className="bg-lime text-ink flex size-9 shrink-0 items-center justify-center rounded-full font-semibold">
                {i + 1}
              </span>
              <span>{t(`steps.${key}`)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
