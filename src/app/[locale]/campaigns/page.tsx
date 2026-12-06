import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { PageHeader } from "@/components/page-header";

export default async function CampaignsPage() {
  const t = await getTranslations("Campaigns");
  return (
    <main>
      <PageHeader title={t("heading")} intro={t("intro")} />
      <div className="container-page pt-2 pb-20">
        <Suspense fallback={<p>{t("loading")}</p>}>
          <CampaignList />
        </Suspense>
      </div>
    </main>
  );
}
