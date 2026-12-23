import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { CampaignSearch } from "@/components/campaign-search";
import { CampaignTypeFilter } from "@/components/campaign-type-filter";
import { PageHeader } from "@/components/page-header";
import { searchText } from "@/lib/search-text";

/** A type slug from the address, or null when it is missing or odd. */
const typeFrom = (raw: string | string[] | undefined) =>
  typeof raw === "string" && /^[a-z0-9-]{1,60}$/.test(raw) ? raw : null;

/** Campaigns run by approved organizations, filtered by type. */
export default async function OrganizationCampaignsPage({
  searchParams,
}: PageProps<"/[locale]/organization-campaigns">) {
  const t = await getTranslations("OrgCampaigns");
  const loading = await getTranslations("Campaigns");
  return (
    <main className="bg-paper">
      <PageHeader title={t("heading")} intro={t("intro")}>
        <Suspense fallback={<div className="h-14 w-full max-w-xl bg-white" />}>
          <Search searchParams={searchParams} />
        </Suspense>
      </PageHeader>
      <div className="container-page flex flex-col gap-8 pt-10 pb-24">
        <Suspense fallback={<p>{loading("loading")}</p>}>
          <Filtered searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** The search box, keeping the chosen type. */
async function Search({
  searchParams,
}: Pick<PageProps<"/[locale]/organization-campaigns">, "searchParams">) {
  const params = await searchParams;
  return (
    <CampaignSearch
      query={searchText(params.q)}
      keep={{ type: typeFrom(params.type) }}
    />
  );
}

/** ?type=help-a-child shows one type's campaigns; ?q= searches them. */
async function Filtered({
  searchParams,
}: Pick<PageProps<"/[locale]/organization-campaigns">, "searchParams">) {
  const params = await searchParams;
  const type = typeFrom(params.type);
  return (
    <>
      <CampaignTypeFilter active={type} />
      <CampaignList
        runBy="organizations"
        type={type}
        query={searchText(params.q)}
        showCount
      />
    </>
  );
}
