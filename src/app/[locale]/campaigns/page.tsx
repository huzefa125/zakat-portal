import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { EditorialHeader } from "@/components/page-header";
import { CategoryFilter } from "@/components/zakat-categories";
import { categoryFromSlug } from "@/modules/campaigns";

export default async function CampaignsPage({
  searchParams,
}: PageProps<"/[locale]/campaigns">) {
  const t = await getTranslations("Campaigns");
  return (
    <main className="bg-paper">
      <EditorialHeader
        kicker={t("tag")}
        title={t("heading")}
        intro={t("intro")}
      />
      <div className="container-page pb-24">
        <Suspense fallback={<p>{t("loading")}</p>}>
          <Filtered searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** ?category=fuqara shows one category's campaigns; anything else shows all. */
async function Filtered({
  searchParams,
}: Pick<PageProps<"/[locale]/campaigns">, "searchParams">) {
  const category = categoryFromSlug((await searchParams).category);
  return (
    <>
      <CategoryFilter active={category} />
      <CampaignList category={category} runBy="site" lead />
    </>
  );
}
