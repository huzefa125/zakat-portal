import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { DonorCount } from "@/components/donor-count";
import { Folder } from "@/components/folder";
import { HeroBento } from "@/components/hero-bento";
import { Marquee } from "@/components/marquee";
import { QuickGive } from "@/components/quick-give";
import { StepArt } from "@/components/step-art";
import { Link } from "@/i18n/navigation";

const ways = [
  { key: "general", href: "/donate", image: "/images/meal.jpg" },
  { key: "campaigns", href: "/campaigns", image: "/images/kids-play.jpg" },
  { key: "calculator", href: "/calculator", image: "/images/mosque.jpg" },
  { key: "community", href: "/signup", image: "/images/children.jpg" },
] as const;
const steps = ["s1", "s2", "s3"] as const;
const faqs = ["what", "who", "login", "safe", "receipt", "fee"] as const;

// Small photos floating around the donor count: [image, position].
const floaters = [
  ["/images/children.jpg", "start-0 top-6 size-20 sm:size-24"],
  ["/images/kids-play.jpg", "start-[8%] bottom-4 size-16 sm:size-20"],
  ["/images/girl-gift.jpg", "end-[4%] top-0 size-16 sm:size-20"],
  ["/images/meal.jpg", "end-[10%] bottom-10 size-20 sm:size-24"],
] as const;

export default async function HomePage() {
  const t = await getTranslations("Home");
  const campaigns = await getTranslations("Campaigns");

  return (
    <main className="flex flex-col">
      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div
          aria-hidden="true"
          className="bg-lime/25 absolute start-1/2 top-0 -z-10 h-96 w-[48rem] -translate-x-1/2 rounded-full blur-3xl rtl:translate-x-1/2"
        />
        <div className="container-page flex flex-col items-center pt-12 pb-16 text-center sm:pt-16">
          <h1 className="max-w-3xl text-4xl leading-[1.1] sm:text-6xl rtl:leading-normal">
            {t("heading")}
          </h1>
          <p className="mt-5 max-w-md text-black/60">{t("intro")}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/donate" className="btn-primary">
              {t("donate")}
            </Link>
            <Link href="/calculator" className="btn-secondary">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="size-3 fill-current rtl:-scale-x-100"
              >
                <path d="M6 4v16l14-8z" />
              </svg>
              {t("calculate")}
            </Link>
          </div>
          <div className="mt-10 w-full text-start">
            <HeroBento />
          </div>
        </div>
      </section>

      {/* Steps on lime */}
      <section className="container-page py-10">
        <div className="bg-lime rounded-[2rem] px-6 py-14 text-center sm:px-12 sm:py-20">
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

      {/* Community count */}
      <section className="relative isolate overflow-hidden bg-gradient-to-b from-white via-[#f6faec] to-white py-20">
        <div className="container-page relative">
          {floaters.map(([src, position]) => (
            <div
              key={src}
              aria-hidden="true"
              className={`absolute overflow-hidden rounded-2xl max-md:hidden ${position}`}
            >
              <Image
                src={src}
                alt=""
                fill
                sizes="96px"
                className="object-cover grayscale"
              />
            </div>
          ))}
          <div className="relative mx-auto flex max-w-xl flex-col items-center gap-4 text-center">
            <p className="text-xl sm:text-2xl">{t("community.text")}</p>
            <Suspense fallback={<p className="h-32" />}>
              <DonorCount />
            </Suspense>
            <Link href="/donate" className="btn-primary mt-2 py-2.5 text-xs">
              {t("community.action")}
            </Link>
          </div>
        </div>
      </section>

      <Marquee text={t("marquee")} />

      {/* Ways to give */}
      <section className="container-page py-16">
        <div className="mx-auto mb-10 max-w-md text-center">
          <h2 className="text-3xl sm:text-4xl">{t("waysTitle")}</h2>
          <p className="mt-3 text-sm text-black/55">{t("waysIntro")}</p>
        </div>
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {ways.map(({ key, href, image }) => (
            <li key={key}>
              <Link href={href} className="group block">
                <Folder tone="#d4d4d4" className="aspect-[4/4.4]">
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 260px, 50vw"
                    className="object-cover grayscale transition duration-500 group-hover:scale-105 group-hover:grayscale-0"
                  />
                </Folder>
                <h3 className="mt-3 text-lg">{t(`ways.${key}.title`)}</h3>
                <p className="text-xs text-black/55">{t(`ways.${key}.text`)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ */}
      <section id="faq" className="container-page scroll-mt-24 py-10">
        <div className="bg-cream rounded-[2rem] px-6 py-14 sm:px-14">
          <div className="flex flex-col items-center text-center">
            <span className="bg-lime flex size-14 items-center justify-center rounded-full text-3xl">
              ?
            </span>
            <h2 className="mt-4 text-3xl sm:text-4xl">{t("faqTitle")}</h2>
            <p className="mt-2 text-sm text-black/55">{t("faqIntro")}</p>
          </div>
          <div className="mt-10 border-b border-black/10">
            {faqs.map((key) => (
              <details
                key={key}
                className="group border-t border-black/10 py-5"
              >
                <summary className="text-forest flex cursor-pointer list-none items-center justify-between gap-4 text-lg [&::-webkit-details-marker]:hidden">
                  {t(`faq.${key}.q`)}
                  <span
                    aria-hidden="true"
                    className="flex size-6 shrink-0 items-center justify-center rounded-full border border-current text-sm transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm text-black/65">
                  {t(`faq.${key}.a`)}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Closing band */}
      <section className="container-page py-16">
        <div className="bg-forest grid items-center gap-10 rounded-[2rem] px-6 py-14 text-white sm:px-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div className="flex flex-col items-start gap-5">
            <h2 className="text-3xl sm:text-5xl rtl:leading-normal">
              {t("bandTitle")}
            </h2>
            <p className="max-w-md text-white/75">{t("bandText")}</p>
            <Link href="/calculator" className="btn-light">
              {t("calculate")}
            </Link>
          </div>
          <QuickGive />
        </div>
      </section>
    </main>
  );
}
