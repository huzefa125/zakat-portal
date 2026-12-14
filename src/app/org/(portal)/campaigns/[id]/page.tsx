import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { usd } from "@/components/admin/format";
import { ReviewBadge } from "@/components/admin/org-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import { OrgCampaignForm } from "@/components/org/org-campaign-form";
import { campaignTypeChoices } from "@/modules/admin/campaign-types";
import { Skeleton } from "@/components/ui/skeleton";
import { CATEGORY_LABELS } from "@/modules/campaigns/categories";
import { getOrgCampaign } from "@/modules/orgs";

export const metadata: Metadata = { title: "Campaign" };

export default function CampaignPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Campaign params={params} />
    </Suspense>
  );
}

async function Campaign({ params }: { params: Promise<{ id: string }> }) {
  const campaign = await getOrgCampaign((await params).id);
  if (!campaign) notFound();
  const types = await campaignTypeChoices(campaign.typeId);
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{campaign.title}</h1>
          {campaign.isActive ? (
            <span className="text-sm">Live</span>
          ) : (
            <ReviewBadge review={campaign.review} />
          )}
        </div>
        {campaign.review === "CHANGES" && campaign.reviewNote && (
          <p className="mt-3 rounded-lg border border-destructive/40 px-3 py-2 text-sm">
            <span className="font-medium">Changes needed: </span>
            {campaign.reviewNote}
          </p>
        )}
      </section>
      {campaign.editable ? (
        <OrgCampaignForm campaign={campaign} types={types} />
      ) : (
        <SectionCard title="Details">
          <p className="whitespace-pre-line text-sm">{campaign.story}</p>
          <p className="mt-3 text-sm text-muted-foreground">
            Category:{" "}
            {campaign.category ? CATEGORY_LABELS[campaign.category] : "none"}.
            Goal: {campaign.goalCents ? usd(campaign.goalCents) : "none"}.
            Approved campaigns are changed by our team: contact us with what to
            update.
          </p>
        </SectionCard>
      )}
    </div>
  );
}
