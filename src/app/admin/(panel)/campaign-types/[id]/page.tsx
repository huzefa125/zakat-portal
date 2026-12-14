import { ArrowLeft, Eye, EyeOff, Tags, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CampaignTypeForm } from "@/components/admin/campaign-type-form";
import { SectionCard } from "@/components/admin/section-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { can, getCampaignType, requireAdmin } from "@/modules/admin";
import {
  deleteCampaignTypeAction,
  setCampaignTypeActiveAction,
  updateCampaignTypeAction,
} from "../actions";

export const metadata: Metadata = { title: "Campaign type" };

export default function CampaignTypePage({
  params,
  searchParams,
}: PageProps<"/admin/campaign-types/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/campaign-types">
          <ArrowLeft /> All campaign types
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <Type params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Type({
  params,
  searchParams,
}: Pick<PageProps<"/admin/campaign-types/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const [admin, type, query] = await Promise.all([
    requireAdmin("campaigns.view"),
    getCampaignType(id),
    searchParams,
  ]);
  if (!type) notFound();
  const manage = can(admin, "campaigns.manage");
  return (
    <>
      {typeof query.error === "string" && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive"
        >
          {query.error}
        </p>
      )}
      {query.saved === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">Saved.</p>
      )}
      <SectionCard
        icon={Tags}
        title={type.name.en ?? "Campaign type"}
        action={
          <>
            {!type.isActive && <Badge variant="outline">Hidden</Badge>}
            <span className="text-xs text-muted-foreground">
              {type.campaigns} {type.campaigns === 1 ? "campaign" : "campaigns"}
            </span>
          </>
        }
      >
        {manage ? (
          <CampaignTypeForm
            action={updateCampaignTypeAction.bind(null, type.id)}
            type={type}
            submit="Save type"
          />
        ) : (
          <dl className="grid gap-2 text-sm">
            <dt className="text-muted-foreground">Link name</dt>
            <dd>{type.slug}</dd>
          </dl>
        )}
      </SectionCard>
      {manage && (
        <SectionCard
          icon={type.isActive ? EyeOff : Eye}
          title={type.isActive ? "Hide or delete" : "Show or delete"}
        >
          <div className="flex flex-col gap-3 text-sm">
            <p className="text-muted-foreground">
              {type.isActive
                ? "Hiding takes it off the forms and the public filter. Campaigns that use it keep it."
                : "This type is hidden. Show it to offer it again on the forms and the public filter."}
            </p>
            <div className="flex flex-wrap gap-2">
              <form
                action={setCampaignTypeActiveAction.bind(
                  null,
                  type.id,
                  !type.isActive,
                )}
              >
                <Button type="submit" size="sm" variant="outline">
                  {type.isActive ? <EyeOff /> : <Eye />}
                  {type.isActive ? "Hide type" : "Show type"}
                </Button>
              </form>
              <form action={deleteCampaignTypeAction.bind(null, type.id)}>
                <Button
                  type="submit"
                  size="sm"
                  variant="destructive"
                  disabled={type.campaigns > 0}
                >
                  <Trash2 /> Delete type
                </Button>
              </form>
            </div>
            {type.campaigns > 0 && (
              <p className="text-xs text-muted-foreground">
                It can&apos;t be deleted while campaigns use it.
              </p>
            )}
          </div>
        </SectionCard>
      )}
    </>
  );
}
