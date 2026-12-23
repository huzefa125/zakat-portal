import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { CampaignSearch } from "@/components/campaign-search";
import { PageHeader } from "@/components/page-header";
import { CategoryFilter } from "@/components/zakat-categories";
import { searchText } from "@/lib/search-text";
import { categoryFromSlug } from "@/modules/campaigns";
import { categorySlug } from "@/modules/campaigns/categories";

export default async function CampaignsPage({
  searchParams,
}: PageProps<"/[locale]/campaigns">) {
  const t = await getTranslations("Campaigns");
  return (
    <main className="bg-paper">
      <PageHeader kicker={t("tag")} title={t("heading")} intro={t("intro")}>
        <Suspense fallback={<div className="h-14 w-full max-w-xl bg-white" />}>
          <Search searchParams={searchParams} />
        </Suspense>
      </PageHeader>
      <div className="container-page flex flex-col gap-8 pt-10 pb-24">
        <Suspense fallback={<p>{t("loading")}</p>}>
          <Filtered searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** The search box, keeping the chosen category. */
async function Search({
  searchParams,
}: Pick<PageProps<"/[locale]/campaigns">, "searchParams">) {
  const params = await searchParams;
  const category = categoryFromSlug(params.category);
  return (
    <CampaignSearch
      query={searchText(params.q)}
      keep={{ category: category && categorySlug(category) }}
    />
  );
}

/** ?category=fuqara shows one category's campaigns; ?q= searches them. */
async function Filtered({
  searchParams,
}: Pick<PageProps<"/[locale]/campaigns">, "searchParams">) {
  const params = await searchParams;
  const category = categoryFromSlug(params.category);
  return (
    <>
      <CategoryFilter active={category} />
      <CampaignList
        category={category}
        runBy="site"
        query={searchText(params.q)}
        showCount
      />
    </>
  );
}
