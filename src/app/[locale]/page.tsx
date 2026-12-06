import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Backdrop } from "@/components/backdrop";
import { CampaignList } from "@/components/campaign-list";
import { FeatureIcon } from "@/components/feature-icon";
import { HeroArt } from "@/components/hero-art";
import { PhotoCard } from "@/components/photo-card";
import { QuickGive } from "@/components/quick-give";
import { SectionHeading } from "@/components/section-heading";
import { Link } from "@/i18n/navigation";

const features = ["secure", "receipt", "guest", "languages"] as const;
const ways = [
  { key: "general", href: "/donate", image: "/images/bread.jpg" },
  { key: "campaigns", href: "/campaigns", image: "/images/volunteers.jpg" },
  { key: "calculator", href: "/calculator", image: "/images/mosque.jpg" },
] as const;
const steps = ["s1", "s2", "s3"] as const;
const faqs = ["what", "who", "login", "safe", "receipt", "fee"] as const;

export default async function HomePage() {
  const t = await getTranslations("Home");
  const campaigns = await getTranslations("Campaigns");

  return (
    <main className="flex flex-col">
      <section className="relative isolate overflow-hidden">
        <Backdrop />
        <div className="container-page grid items-center gap-8 pt-10 pb-20 lg:grid-cols-[1fr_1.1fr] lg:pt-14 lg:pb-24">
          <div className="flex flex-col items-start gap-6">
            <h1 className="text-5xl leading-[1.08] font-bold uppercase sm:text-6xl lg:text-7xl rtl:leading-normal">
              {t("heading")}
            </h1>
            <p className="max-w-md text-lg text-black/60">{t("intro")}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Link href="/donate" className="btn-primary">
                {t("donate")}
              </Link>
              <Link
                href="/calculator"
                className="btn border-ink hover:bg-ink border hover:text-white"
              >
                {t("calculate")}
              </Link>
            </div>
          </div>
          <HeroArt src="/images/hero.jpg" alt={t("heroAlt")} />
        </div>
      </section>

      {/* Sits half over the hero. */}
      <section className="container-page relative z-10 -mt-12">
        <ul className="card grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((key) => (
            <li key={key} className="flex flex-col gap-3">
              <FeatureIcon name={key} />
              <h2 className="text-xl font-bold">
                {t(`features.${key}.title`)}
              </h2>
              <p className="text-sm text-black/55">
                {t(`features.${key}.text`)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page py-20">
        <SectionHeading title={t("waysTitle")} intro={t("waysIntro")} />
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {ways.map(({ key, href, image }) => (
            <li key={key}>
              <PhotoCard
                href={href}
                image={image}
                title={t(`ways.${key}.title`)}
                text={t(`ways.${key}.text`)}
                action={t(`ways.${key}.action`)}
              />
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-white py-20">
        <div className="container-page">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-xl">
              <h2 className="text-4xl font-bold sm:text-5xl rtl:leading-normal">
                {campaigns("heading")}
              </h2>
              <p className="mt-3 text-black/55">{campaigns("intro")}</p>
            </div>
            <Link
              href="/campaigns"
              className="btn border-ink hover:bg-ink border text-xs hover:text-white"
            >
              {t("allCampaigns")}
            </Link>
          </div>
          <Suspense fallback={<p>{campaigns("loading")}</p>}>
            <CampaignList limit={3} />
          </Suspense>
        </div>
      </section>

      <section className="container-page py-20">
        <SectionHeading title={t("how")} />
        <ol className="grid gap-10 sm:grid-cols-3 sm:gap-6">
          {steps.map((key, index) => (
            <li key={key} className="relative text-center">
              {index < steps.length - 1 && (
                <span
                  aria-hidden="true"
                  className="absolute start-[calc(50%+2.5rem)] top-7 w-[calc(100%-3.5rem)] border-t-2 border-dashed border-black/15 max-sm:hidden"
                />
              )}
              <span className="bg-ink text-white mx-auto flex size-14 items-center justify-center rounded-3xl rounded-ss-md text-xl font-bold">
                {index + 1}
              </span>
              <h3 className="mt-5 text-2xl font-bold">
                {t(`steps.${key}.title`)}
              </h3>
              <p className="mx-auto mt-2 max-w-xs text-black/55">
                {t(`steps.${key}.text`)}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-brand-700 py-20 text-white">
        <div className="container-page grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="flex flex-col items-start gap-5">
            <h2 className="text-4xl font-bold sm:text-5xl rtl:leading-normal">
              {t("bandTitle")}
            </h2>
            <p className="max-w-md text-white/80">{t("bandText")}</p>
            <Link href="/calculator" className="btn-light">
              {t("calculate")}
            </Link>
          </div>
          <QuickGive />
        </div>
      </section>

      <section className="container-page grid gap-10 py-20 lg:grid-cols-[1fr_1.5fr]">
        <div>
          <h2 className="text-4xl font-bold">{t("faqTitle")}</h2>
        </div>
        <div className="flex flex-col gap-3">
          {faqs.map((key) => (
            <details
              key={key}
              className="group rounded-3xl rounded-ss-md bg-white p-5 shadow-[0_10px_40px_-20px_rgb(0_0_0/0.18)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold [&::-webkit-details-marker]:hidden">
                {t(`faq.${key}.q`)}
                <span
                  aria-hidden="true"
                  className="bg-brand-50 flex size-8 shrink-0 items-center justify-center rounded-full text-lg transition group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 text-black/65">{t(`faq.${key}.a`)}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="bg-brand-100 py-16">
        <div className="container-page flex flex-col items-center gap-5 text-center">
          <h2 className="text-4xl font-bold sm:text-5xl rtl:leading-normal">
            {t("ctaTitle")}
          </h2>
          <p className="max-w-md">{t("ctaText")}</p>
          <Link href="/donate" className="btn-primary">
            {t("donate")}
          </Link>
        </div>
      </section>
    </main>
  );
}
