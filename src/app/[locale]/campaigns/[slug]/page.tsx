import { notFound } from "next/navigation";
import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignProgress } from "@/components/campaign-progress";
import { DonateSection } from "@/components/donate-section";
import { SplitPage } from "@/components/split-page";
import { campaignImage } from "@/lib/campaign-image";
import { getCampaign } from "@/modules/campaigns";

async function Campaign({ params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const { slug } = await params;
  const locale = (await rootLocale()) as string;
  const campaign = await getCampaign(slug, locale);
  if (!campaign) notFound();
  const t = await getTranslations("Campaigns");
  const donate = await getTranslations("Donate");
  const categories = await getTranslations("Categories");
  return (
    <SplitPage
      title={campaign.title}
      intro={campaign.description}
      tag={
        campaign.category
          ? categories(`items.${campaign.category}.name`)
          : t("tag")
      }
      image={campaignImage(campaign.slug, campaign.imageId)}
    >
      <div className="flex flex-col gap-6">
        <h2 className="text-3xl">{donate("heading")}</h2>
        <div className="bg-cream rounded-none p-4">
          <CampaignProgress campaign={campaign} locale={locale} />
        </div>
        <DonateSection campaignSlug={campaign.slug} />
      </div>
    </SplitPage>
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
