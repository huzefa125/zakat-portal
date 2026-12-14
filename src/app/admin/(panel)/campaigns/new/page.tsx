import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CampaignForm } from "@/components/admin/campaign-form";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Suspense } from "react";
import { campaignTypeChoices, requireAdmin } from "@/modules/admin";
import { organizationChoices } from "@/modules/orgs";

export const metadata: Metadata = { title: "New campaign" };

export default function NewCampaignPage() {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/campaigns">
          <ArrowLeft /> All campaigns
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[40rem] rounded-xl" />}>
        <NewForm />
      </Suspense>
    </div>
  );
}

async function NewForm() {
  await requireAdmin("campaigns.manage");
  const [organizations, types] = await Promise.all([
    organizationChoices(),
    campaignTypeChoices(),
  ]);
  return <CampaignForm organizations={organizations} types={types} />;
}
