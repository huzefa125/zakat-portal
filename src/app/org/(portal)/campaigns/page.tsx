import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  EmptyState,
  FilterBar,
  ResultBar,
  SearchField,
  SortableHead,
  TablePager,
} from "@/components/admin/data-table";
import { usd, when } from "@/components/admin/format";
import { ReviewBadge } from "@/components/admin/org-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listOrgCampaigns, parseOrgCampaignFilters } from "@/modules/orgs";

export const metadata: Metadata = { title: "Campaigns" };

const BASE = "/org/campaigns";

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function CampaignsPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Campaigns searchParams={searchParams} />
    </Suspense>
  );
}

async function Campaigns({ searchParams }: { searchParams: Search }) {
  const query = await searchParams;
  const filters = parseOrgCampaignFilters(query);
  const result = await listOrgCampaigns(filters);
  const head = { basePath: BASE, query: filters };
  return (
    <div className="flex flex-col gap-4">
      {query.sent === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">
          Sent for review. We will email you when it is approved or if it needs
          changes.
        </p>
      )}
      <SectionCard
        title="Campaigns"
        bodyClassName="p-0"
        action={
          <Button size="sm" asChild>
            <Link href="/org/campaigns/new">Request new campaign</Link>
          </Button>
        }
      >
        <FilterBar basePath={BASE} query={filters} className="lg:grid-cols-2">
          <SearchField value={filters.q} placeholder="Campaign title" />
        </FilterBar>
        <ResultBar
          total={result.total}
          page={filters.page}
          size={filters.size}
          noun="campaigns"
        />
        {result.rows.length ? (
          <Table className="min-w-[44rem]">
            <TableHeader className="bg-surface-sunken">
              <TableRow>
                <SortableHead {...head} label="Campaign" column="title" />
                <TableHead className="px-4">Status</TableHead>
                <SortableHead
                  {...head}
                  label="Raised"
                  column="raised"
                  first="desc"
                  className="text-right"
                />
                <SortableHead
                  {...head}
                  label="Goal"
                  column="goal"
                  first="desc"
                  className="text-right"
                />
                <SortableHead
                  {...head}
                  label="Updated"
                  column="updated"
                  first="desc"
                />
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="px-4">
                    <Link
                      href={`/org/campaigns/${c.id}`}
                      className="font-medium hover:underline"
                    >
                      {c.title}
                    </Link>
                    {c.review === "CHANGES" && c.reviewNote && (
                      <span className="block max-w-md text-xs text-muted-foreground">
                        {c.reviewNote}
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="px-4">
                    {c.isActive ? (
                      <span className="text-sm">Live</span>
                    ) : (
                      <ReviewBadge review={c.review} />
                    )}
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {usd(c.raisedCents)}
                    <span className="block text-xs text-muted-foreground">
                      {c.gifts} {c.gifts === 1 ? "gift" : "gifts"}
                    </span>
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {c.goalCents ? usd(c.goalCents) : "-"}
                  </TableCell>
                  <TableCell className="px-4 text-sm text-muted-foreground">
                    {when(c.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : filters.q ? (
          <EmptyState filtered basePath={BASE} noun="campaigns" />
        ) : (
          <p className="p-4 text-sm text-muted-foreground">
            No campaigns yet. Requests can be made once your organization is
            approved.
          </p>
        )}
        <TablePager
          basePath={BASE}
          query={filters}
          page={filters.page}
          pageCount={result.pageCount}
          size={filters.size}
        />
      </SectionCard>
    </div>
  );
}
