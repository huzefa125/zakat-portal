import { BadgeCheck, CalendarDays, ChevronLeft } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignCard } from "@/components/campaign-card";
import { DonateSection } from "@/components/donate-section";
import { FeatureIcon } from "@/components/feature-icon";
import { ShareCampaign } from "@/components/share-campaign";
import { Link } from "@/i18n/navigation";
import { campaignImage } from "@/lib/campaign-image";
import { formatUsd } from "@/lib/money";
import { getCampaign, listCampaigns } from "@/modules/campaigns";
import { countryName } from "@/modules/orgs";

async function Campaign({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const locale = (await rootLocale()) as string;
  const campaign = await getCampaign(slug, locale);
  if (!campaign) notFound();
  const [t, categories, features, format, all] = await Promise.all([
    getTranslations("CampaignPage"),
    getTranslations("Categories"),
    getTranslations("Home.features"),
    getFormatter(),
    listCampaigns(locale),
  ]);

  const org = campaign.organization;
  const back = org
    ? { href: "/organization-campaigns", label: t("backOrg") }
    : { href: "/campaigns", label: t("backZakat") };
  const money = (cents: number) => formatUsd(cents, locale, { whole: true });
  const percent = campaign.goalCents
    ? Math.min(
        100,
        Math.floor((campaign.raisedCents / campaign.goalCents) * 100),
      )
    : null;
  const tags = [
    campaign.type?.name,
    campaign.category && categories(`items.${campaign.category}.name`),
  ].filter((tag): tag is string => Boolean(tag));

  // Others of the same type (or run the same way), newest first.
  const more = all
    .filter(
      (c) =>
        c.slug !== campaign.slug &&
        c.byOrganization === campaign.byOrganization &&
        (!campaign.type || c.type?.slug === campaign.type.slug),
    )
    .slice(0, 3);

  const stats = [
    { label: t("raised"), value: money(campaign.raisedCents) },
    {
      label: t("goal"),
      value: campaign.goalCents ? money(campaign.goalCents) : t("noGoal"),
    },
    { label: t("gifts"), value: format.number(campaign.gifts) },
  ];

  return (
    <div className="container-page pt-8 pb-24">
      <Link
        href={back.href}
        className="hover:text-forest mb-10 inline-flex items-center gap-1 text-sm text-black/60"
      >
        <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
        {back.label}
      </Link>

      {/* Like the top of a magazine story: kicker, headline, byline. */}
      <header className="mb-10 flex max-w-4xl flex-col gap-5">
        {tags.length > 0 && <p className="kicker">{tags.join(" · ")}</p>}
        <h1 className="font-display text-forest text-5xl leading-[1.05] sm:text-6xl lg:text-7xl rtl:leading-normal">
          {campaign.title}
        </h1>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-black/65">
          <span className="flex items-center gap-2.5">
            <span className="bg-forest font-display flex size-9 items-center justify-center rounded-full text-base text-white">
              {(org?.name ?? "Z").slice(0, 1)}
            </span>
            <span>
              {org ? t("runBy", { name: org.name }) : t("runBySite")}
              {org && (
                <span className="text-black/45">
                  {" "}
                  · {countryName(org.country)}
                </span>
              )}
            </span>
          </span>
          {org && (
            <span className="text-emerald flex items-center gap-1.5 font-medium">
              <BadgeCheck className="size-4" aria-hidden />
              {t("checked")}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4" aria-hidden />
            {t("started", {
              date: format.dateTime(new Date(campaign.createdAt), {
                dateStyle: "medium",
              }),
            })}
          </span>
        </div>
      </header>

      <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-16">
        <article className="flex flex-col gap-12">
          <div className="relative aspect-[16/10] overflow-hidden bg-black/5">
            <Image
              src={campaignImage(campaign.slug, campaign.imageId)}
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 820px, 100vw"
              className="hero-zoom object-cover"
            />
          </div>

          <section aria-label={t("raised")} className="flex flex-col gap-5">
            <dl className="grid grid-cols-3 border-y border-black/10 py-6 [&>div:not(:first-child)]:border-s [&>div:not(:first-child)]:border-black/10 [&>div:not(:first-child)]:ps-5 sm:[&>div:not(:first-child)]:ps-8">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col gap-1.5">
                  <dt className="text-xs tracking-wide text-black/55">
                    {s.label}
                  </dt>
                  <dd className="font-display text-forest text-2xl sm:text-4xl">
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>
            {percent !== null && (
              <div className="flex items-center gap-4">
                <div
                  role="progressbar"
                  aria-label={t("funded", { percent })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  className="h-1 flex-1 overflow-hidden bg-black/10"
                >
                  <div
                    className="bar-grow bg-gold h-full"
                    style={{ width: `${Math.max(percent, 1)}%` }}
                  />
                </div>
                <p className="shrink-0 text-sm font-semibold">
                  {t("funded", { percent })}
                </p>
              </div>
            )}
          </section>

          <section className="flex max-w-2xl flex-col gap-5">
            <h2 className="font-display text-forest text-3xl">{t("about")}</h2>
            <p className="drop-cap text-lg leading-8 whitespace-pre-line text-black/75">
              {campaign.description}
            </p>
          </section>

          {campaign.category && (
            <section className="border-gold flex max-w-2xl flex-col gap-3 border-s-2 ps-6">
              <h2 className="kicker">{t("zakatGoesTo")}</h2>
              <p className="font-display text-forest text-3xl italic rtl:not-italic">
                {categories(`items.${campaign.category}.name`)}
              </p>
              <p className="text-black/65">
                {categories(`items.${campaign.category}.text`)}
              </p>
            </section>
          )}

          <ShareCampaign
            title={campaign.title}
            url={`${process.env.SITE_URL ?? ""}/campaigns/${campaign.slug}`}
          />
        </article>

        <aside
          id="give"
          className="flex flex-col gap-6 lg:sticky lg:top-28"
          aria-label={t("give")}
        >
          <div className="border-t-gold border border-t-[3px] border-black/[0.07] bg-white p-6 shadow-[0_40px_80px_-56px_rgb(8_61_41/0.5)] sm:p-8">
            <h2 className="font-display text-forest mb-6 text-3xl">
              {t("give")}
            </h2>
            <DonateSection campaignSlug={campaign.slug} />
          </div>
          <ul className="divide-y divide-black/10 border-y border-black/10">
            {(["secure", "receipt"] as const).map((key) => (
              <li key={key} className="flex items-start gap-4 py-5">
                <span className="text-forest mt-0.5">
                  <FeatureIcon name={key} plain />
                </span>
                <div>
                  <h3 className="text-base font-semibold">
                    {features(`${key}.title`)}
                  </h3>
                  <p className="mt-1 text-sm text-black/60">
                    {features(`${key}.text`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>

      {more.length > 0 && (
        <section className="mt-24 flex flex-col gap-10 border-t border-black/10 pt-16">
          <div className="flex items-end justify-between gap-4">
            <h2 className="font-display text-forest text-4xl">{t("more")}</h2>
            <Link
              href={
                org && campaign.type
                  ? `${back.href}?type=${campaign.type.slug}`
                  : back.href
              }
              className="text-forest text-sm font-semibold hover:underline"
            >
              {t("seeAll")}
            </Link>
          </div>
          <ul className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((c) => (
              <li key={c.slug}>
                <CampaignCard campaign={c} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default async function CampaignPage({
  params,
}: PageProps<"/[locale]/campaigns/[slug]">) {
  const t = await getTranslations("Campaigns");
  return (
    <main className="bg-paper">
      <Suspense
        fallback={<p className="container-page py-12">{t("loading")}</p>}
      >
        <Campaign params={params} />
      </Suspense>
    </main>
  );
}
