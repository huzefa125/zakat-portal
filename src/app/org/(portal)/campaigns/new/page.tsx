import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { SectionCard } from "@/components/admin/section-card";
import { OrgCampaignForm } from "@/components/org/org-campaign-form";
import { campaignTypeChoices } from "@/modules/admin/campaign-types";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { requireOrgMember } from "@/modules/orgs";

export const metadata: Metadata = { title: "Request a campaign" };

export default function NewCampaignPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <NewCampaign />
    </Suspense>
  );
}

async function NewCampaign() {
  const user = await requireOrgMember(["OWNER"]);
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
    select: { status: true },
  });
  if (org.status !== "APPROVED") {
    return (
      <SectionCard title="Request a campaign">
        <p className="mb-4 text-sm text-muted-foreground">
          Campaigns can be requested once your organization is approved.
        </p>
        <Button size="sm" variant="outline" asChild>
          <Link href="/org/apply">See your application</Link>
        </Button>
      </SectionCard>
    );
  }
  return <OrgCampaignForm types={await campaignTypeChoices()} />;
}
