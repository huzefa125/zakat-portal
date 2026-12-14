import { Plus, Tags } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CampaignTypeForm } from "@/components/admin/campaign-type-form";
import { SectionCard } from "@/components/admin/section-card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { can, listCampaignTypes, requireAdmin } from "@/modules/admin";
import { createCampaignTypeAction } from "./actions";

export const metadata: Metadata = { title: "Campaign types" };

export default function CampaignTypesPage({
  searchParams,
}: PageProps<"/admin/campaign-types">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Types searchParams={searchParams} />
    </Suspense>
  );
}

async function Types({
  searchParams,
}: Pick<PageProps<"/admin/campaign-types">, "searchParams">) {
  const [admin, types, query] = await Promise.all([
    requireAdmin("campaigns.view"),
    listCampaignTypes(),
    searchParams,
  ]);
  const manage = can(admin, "campaigns.manage");
  return (
    <div className="flex flex-col gap-4">
      {typeof query.error === "string" && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive"
        >
          {query.error}
        </p>
      )}
      {query.added === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">
          Type added.
        </p>
      )}
      <SectionCard
        icon={Tags}
        title={`Campaign types (${types.length})`}
        bodyClassName="p-0"
      >
        <p className="border-b px-4 py-3 text-xs text-muted-foreground">
          Organizations pick one of these when they ask for a campaign, and
          donors can filter the Campaigns page by them.
        </p>
        {types.length ? (
          <ul>
            {types.map((t) => (
              <li key={t.id} className="border-b last:border-0">
                <Link
                  href={`/admin/campaign-types/${t.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm transition-colors hover:bg-row-hover"
                >
                  <span className="w-8 text-xs text-muted-foreground tabular-nums">
                    {t.sortOrder}
                  </span>
                  <span className="font-medium">{t.name.en}</span>
                  {t.name.ur && (
                    <span dir="rtl" className="text-muted-foreground">
                      {t.name.ur}
                    </span>
                  )}
                  {t.name.ar && (
                    <span dir="rtl" className="text-muted-foreground">
                      {t.name.ar}
                    </span>
                  )}
                  {!t.isActive && <Badge variant="outline">Hidden</Badge>}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {t.campaigns} {t.campaigns === 1 ? "campaign" : "campaigns"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">
            No types yet. Add the first one below.
          </p>
        )}
      </SectionCard>
      {manage && (
        <SectionCard icon={Plus} title="New type">
          <CampaignTypeForm
            action={createCampaignTypeAction}
            submit="Add type"
          />
        </SectionCard>
      )}
    </div>
  );
}
