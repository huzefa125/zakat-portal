import { ArrowLeft, ExternalLink, HandCoins } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteCampaignButton } from "@/components/admin/campaign-actions";
import { CampaignForm } from "@/components/admin/campaign-form";
import { usd, when } from "@/components/admin/format";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { currentAdmin, getAdminCampaign } from "@/modules/admin";

export const metadata: Metadata = { title: "Edit campaign" };

export default function EditCampaignPage({
  params,
  searchParams,
}: PageProps<"/admin/campaigns/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/campaigns">
          <ArrowLeft /> All campaigns
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[40rem] rounded-xl" />}>
        <Edit params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Edit({
  params,
  searchParams,
}: Pick<PageProps<"/admin/campaigns/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const created = (await searchParams).created === "1";
  const [campaign, admin] = await Promise.all([
    getAdminCampaign(id),
    currentAdmin(),
  ]);
  if (!campaign) notFound();
  const pct = campaign.goalCents
    ? Math.round((campaign.raisedCents / campaign.goalCents) * 100)
    : null;

  const facts = [
    { label: "Raised", value: usd(campaign.raisedCents) },
    {
      label: "Goal",
      value: campaign.goalCents
        ? `${usd(campaign.goalCents)} (${pct}%)`
        : "No goal",
    },
    { label: "Paid gifts", value: campaign.gifts.toLocaleString("en-US") },
    { label: "Donors", value: campaign.donors.toLocaleString("en-US") },
    { label: "Created", value: when(campaign.createdAt) },
  ];

  return (
    <>
      {created && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">
          Campaign created.{" "}
          {campaign.isActive
            ? "It is live on the site."
            : "It is a draft: switch on “Show on the site” when it is ready."}
        </p>
      )}

      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{campaign.title.en}</h1>
          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href={`/admin/donations?campaign=${campaign.id}`}>
                <HandCoins /> Donations
              </Link>
            </Button>
            {campaign.isActive && (
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`/en/campaigns/${campaign.slug}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink /> View on site
                </a>
              </Button>
            )}
          </div>
        </div>
        <dl className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-3 lg:grid-cols-5">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {f.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <CampaignForm campaign={campaign} />

      {admin?.role === "OWNER" && (
        <SectionCard title="Delete">
          {campaign.hasDonations ? (
            <p className="text-sm text-muted-foreground">
              This campaign has donations, so it is kept for the records. To
              hide it, switch off “Show on the site” and save.
            </p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm text-muted-foreground">
                No one has given to this campaign yet, so it can be deleted.
              </p>
              <DeleteCampaignButton
                id={campaign.id}
                title={campaign.title.en}
              />
            </div>
          )}
        </SectionCard>
      )}
    </>
  );
}
