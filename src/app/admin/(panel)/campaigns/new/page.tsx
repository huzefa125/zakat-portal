import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CampaignForm } from "@/components/admin/campaign-form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "New campaign" };

export default function NewCampaignPage() {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/campaigns">
          <ArrowLeft /> All campaigns
        </Link>
      </Button>
      <CampaignForm />
    </div>
  );
}
