import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CampaignList } from "@/components/campaign-list";
import { CampaignTypeFilter } from "@/components/campaign-type-filter";
import { EditorialHeader } from "@/components/page-header";

/** Campaigns run by approved organizations, filtered by type. */
export default async function OrganizationCampaignsPage({
  searchParams,
}: PageProps<"/[locale]/organization-campaigns">) {
  const t = await getTranslations("OrgCampaigns");
  const loading = await getTranslations("Campaigns");
  return (
    <main className="bg-paper">
      <EditorialHeader title={t("heading")} intro={t("intro")} />
      <div className="container-page pb-24">
        <Suspense fallback={<p>{loading("loading")}</p>}>
          <Filtered searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

/** ?type=help-a-child shows one type's campaigns; anything else shows all. */
async function Filtered({
  searchParams,
}: Pick<PageProps<"/[locale]/organization-campaigns">, "searchParams">) {
  const raw = (await searchParams).type;
  const type =
    typeof raw === "string" && /^[a-z0-9-]{1,60}$/.test(raw) ? raw : null;
  return (
    <>
      <CampaignTypeFilter active={type} />
      <CampaignList runBy="organizations" type={type} lead />
    </>
  );
}
