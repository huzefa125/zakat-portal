import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { HeroBento } from "@/components/hero-bento";
import { FaqSection } from "@/components/home-faq";
import { HomeHero } from "@/components/home-hero";
import { ImpactSection } from "@/components/home-impact";
// import { Marquee } from "@/components/marquee";
import {
  Benefits,
  ClosingBanner,
  OrgInvite,
  Statement,
} from "@/components/home-sections";
import { StepArt } from "@/components/step-art";
import { CategoriesSection } from "@/components/zakat-categories";
import { Link } from "@/i18n/navigation";

const steps = ["s1", "s2", "s3"] as const;

export default async function HomePage() {
  const t = await getTranslations("Home");
  const campaigns = await getTranslations("Campaigns");

  return (
    <main className="flex flex-col">
      <HomeHero />

      {/* The earlier hero, now the second section: a heading line over the card collage. */}
      <section className="relative isolate overflow-hidden pb-16">
        <div
          aria-hidden="true"
          className="bg-lime/25 absolute start-1/2 top-0 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
        />
        <Statement />
        <div className="container-page -mt-4 sm:-mt-8">
          <HeroBento />
        </div>
      </section>

      {/* Steps on lime */}
      <section className="container-page py-10">
        <div className="bg-lime rounded-none px-6 py-14 text-center sm:px-12 sm:py-20">
          <h2 className="mx-auto max-w-xl text-3xl leading-tight sm:text-4xl rtl:leading-normal">
            {t("how")}
          </h2>
          <ol className="mt-14 grid gap-12 sm:grid-cols-3 sm:gap-8">
            {steps.map((key) => (
              <li key={key} className="flex flex-col items-center">
                <StepArt name={key} />
                <h3 className="mt-6 text-2xl">{t(`steps.${key}.title`)}</h3>
                <p className="mt-2 max-w-60 text-sm text-black/70">
                  {t(`steps.${key}.text`)}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <CategoriesSection />

      {/* Campaigns */}
      <section className="container-page py-16">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-xl">
            <h2 className="text-3xl sm:text-4xl rtl:leading-normal">
              {campaigns("heading")}
            </h2>
            <p className="mt-3 text-black/55">{campaigns("intro")}</p>
          </div>
          <Link href="/campaigns" className="btn-secondary">
            {t("allCampaigns")}
          </Link>
        </div>
        <Suspense fallback={<p>{campaigns("loading")}</p>}>
          <CampaignList limit={3} />
        </Suspense>
      </section>

      <ImpactSection />

      {/* <Marquee text={t("marquee")} /> */}

      <Benefits />

      <OrgInvite />

      <FaqSection />

      <ClosingBanner />
    </main>
  );
}
