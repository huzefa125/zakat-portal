import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { PageHeader } from "@/components/page-header";

export default async function CampaignsPage() {
  const t = await getTranslations("Campaigns");
  return (
    <main>
      <PageHeader
        title={t("heading")}
        intro={t("intro")}
        image="/images/volunteers.jpg"
      />
      <div className="container-page pt-6 pb-16">
        <Suspense fallback={<p>{t("loading")}</p>}>
          <CampaignList />
        </Suspense>
      </div>
    </main>
  );
}
