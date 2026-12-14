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
import { countryName } from "@/modules/orgs/rules";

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
    <div className="container-page pt-8 pb-20">
      <Link
        href={back.href}
        className="hover:text-forest mb-6 inline-flex items-center gap-1 text-sm text-black/60"
      >
        <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden />
        {back.label}
      </Link>

      <div className="grid items-start gap-10 lg:grid-cols-[1.5fr_1fr]">
        <article className="flex flex-col gap-8">
          <div className="relative aspect-[16/9] overflow-hidden bg-black/5">
            <Image
              src={campaignImage(campaign.slug, campaign.imageId)}
              alt=""
              fill
              priority
              sizes="(min-width: 1024px) 760px, 100vw"
              className="object-cover"
            />
            {tags.length > 0 && (
              <ul className="absolute start-4 top-4 flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <li
                    key={tag}
                    className="text-forest bg-white/90 px-3 py-1 text-xs font-medium"
                  >
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <header className="flex flex-col gap-4">
            <h1 className="text-4xl leading-tight sm:text-5xl rtl:leading-normal">
              {campaign.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-black/65">
              <span className="flex items-center gap-2">
                <span className="bg-brand-50 text-emerald flex size-9 items-center justify-center rounded-full font-semibold">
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

          <section
            aria-label={t("raised")}
            className="bg-cream flex flex-col gap-4 p-6"
          >
            <dl className="grid grid-cols-3 gap-4">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col gap-1">
                  <dt className="text-xs text-black/55">{s.label}</dt>
                  <dd className="text-xl font-semibold sm:text-2xl">
                    {s.value}
                  </dd>
                </div>
              ))}
            </dl>
            {percent !== null && (
              <div className="flex flex-col gap-2">
                <div
                  role="progressbar"
                  aria-label={t("funded", { percent })}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                  className="h-2.5 overflow-hidden rounded-full bg-black/[0.08]"
                >
                  <div
                    className="bg-lime-deep h-full rounded-full"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <p className="text-sm font-medium">
                  {t("funded", { percent })}
                </p>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-2xl">{t("about")}</h2>
            <p className="text-base leading-relaxed whitespace-pre-line text-black/75">
              {campaign.description}
            </p>
          </section>

          {campaign.category && (
            <section className="border-forest flex flex-col gap-1 border-s-4 bg-white py-1 ps-5">
              <h2 className="text-sm text-black/55">{t("zakatGoesTo")}</h2>
              <p className="text-lg font-semibold">
                {categories(`items.${campaign.category}.name`)}
              </p>
              <p className="text-sm text-black/65">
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
          className="flex flex-col gap-4 lg:sticky lg:top-28"
          aria-label={t("give")}
        >
          <div className="rounded-none border border-black/[0.08] bg-white p-6 shadow-[0_24px_60px_-36px_rgb(0_0_0/0.35)] sm:p-8">
            <h2 className="mb-5 text-2xl">{t("give")}</h2>
            <DonateSection campaignSlug={campaign.slug} />
          </div>
          {(["secure", "receipt"] as const).map((key) => (
            <div key={key} className="bg-cream flex items-start gap-4 p-5">
              <FeatureIcon name={key} />
              <div>
                <h3 className="text-lg">{features(`${key}.title`)}</h3>
                <p className="mt-1 text-sm text-black/60">
                  {features(`${key}.text`)}
                </p>
              </div>
            </div>
          ))}
        </aside>
      </div>

      {more.length > 0 && (
        <section className="mt-20 flex flex-col gap-6">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-3xl">{t("more")}</h2>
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
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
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
    <main>
      <Suspense
        fallback={<p className="container-page py-12">{t("loading")}</p>}
      >
        <Campaign params={params} />
      </Suspense>
    </main>
  );
}
