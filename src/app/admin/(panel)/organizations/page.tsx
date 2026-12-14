import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  EmptyState,
  FilterBar,
  FilterField,
  listHref,
  ResultBar,
  SearchField,
  SortableHead,
  TablePager,
} from "@/components/admin/data-table";
import { when } from "@/components/admin/format";
import { OrgStatusBadge } from "@/components/admin/org-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { OrgStatus } from "@/generated/prisma/client";
import {
  campaignsToReview,
  COUNTRIES,
  countryName,
  listOrganizations,
  parseOrgFilters,
  STATUS_LABELS,
} from "@/modules/orgs";
import { can, currentAdmin } from "@/modules/admin";

export const metadata: Metadata = { title: "Organizations" };

const BASE = "/admin/organizations";

const FILTERS: (OrgStatus | "")[] = [
  "",
  "SUBMITTED",
  "NEEDS_INFO",
  "APPROVED",
  "SUSPENDED",
  "REJECTED",
  "DRAFT",
];

export default function OrganizationsPage({
  searchParams,
}: PageProps<"/admin/organizations">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Organizations searchParams={searchParams} />
    </Suspense>
  );
}

async function Organizations({
  searchParams,
}: Pick<PageProps<"/admin/organizations">, "searchParams">) {
  const filters = parseOrgFilters(await searchParams);
  const admin = await currentAdmin();
  const [result, toReview] = await Promise.all([
    listOrganizations(filters),
    can(admin, "campaigns.view") ? campaignsToReview() : [],
  ]);
  const head = { basePath: BASE, query: filters };
  return (
    <div className="flex flex-col gap-4">
      {toReview.length > 0 && (
        <SectionCard
          title={`Campaigns to review (${toReview.length})`}
          bodyClassName="p-0"
        >
          <ul className="divide-y text-sm">
            {toReview.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-3 px-4 py-2.5"
              >
                <span className="font-medium">{c.title}</span>
                <span className="text-muted-foreground">
                  {c.organization?.name}
                </span>
                <span className="text-xs text-muted-foreground">
                  {when(c.updatedAt)}
                </span>
                <Button size="sm" variant="outline" className="ml-auto" asChild>
                  <Link href={`/admin/campaigns/${c.id}`}>Review</Link>
                </Button>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
      <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
        {/* Status tabs keep the search, country and sort. */}
        <div className="flex flex-wrap gap-1.5 border-b px-4 py-2.5">
          {FILTERS.map((f) => {
            const count = f
              ? (result.counts[f] ?? 0)
              : Object.entries(result.counts)
                  .filter(([key]) => key !== "DRAFT")
                  .reduce((sum, [, n]) => sum + (n ?? 0), 0);
            return (
              <Button
                key={f || "all"}
                size="sm"
                variant={(filters.status ?? "") === f ? "default" : "outline"}
                asChild
              >
                <Link href={listHref(BASE, filters, { status: f, page: 1 })}>
                  {f ? STATUS_LABELS[f] : "All"}
                  <span className="tabular-nums opacity-70">{count}</span>
                </Link>
              </Button>
            );
          })}
        </div>
        <FilterBar
          basePath={BASE}
          query={filters}
          keep={["status"]}
          className="lg:grid-cols-3"
        >
          <SearchField
            value={filters.q}
            placeholder="Name, email or registration number"
          />
          <FilterField label="Country">
            <Select name="country" defaultValue={filters.country ?? "all"}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All countries</SelectItem>
                {COUNTRIES.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FilterField>
        </FilterBar>
        <ResultBar
          total={result.total}
          page={filters.page}
          size={filters.size}
          noun="organizations"
        />
        {result.rows.length ? (
          <Table className="min-w-[48rem]">
            <TableHeader className="bg-surface-sunken">
              <TableRow>
                <SortableHead {...head} label="Organization" column="name" />
                <SortableHead {...head} label="Status" column="status" />
                <SortableHead
                  {...head}
                  label="Sent"
                  column="sent"
                  first="desc"
                />
                <SortableHead
                  {...head}
                  label="Campaigns"
                  column="campaigns"
                  first="desc"
                  className="text-right"
                />
                <TableHead className="px-4 text-right" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {result.rows.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="px-4">
                    <Link
                      href={`/admin/organizations/${o.id}`}
                      className="font-medium hover:underline"
                    >
                      {o.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {countryName(o.country)}
                    </span>
                  </TableCell>
                  <TableCell className="px-4">
                    <OrgStatusBadge status={o.status} />
                  </TableCell>
                  <TableCell className="px-4 text-sm">
                    {o.submittedAt ? when(o.submittedAt) : "-"}
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {o._count.campaigns}
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <Button
                      size="sm"
                      variant={o.status === "SUBMITTED" ? "default" : "outline"}
                      asChild
                    >
                      <Link href={`/admin/organizations/${o.id}`}>
                        {o.status === "SUBMITTED" ? "Review" : "Open"}
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <EmptyState
            filtered={Boolean(filters.q || filters.status || filters.country)}
            basePath={BASE}
            noun="organizations"
          />
        )}
        <TablePager
          basePath={BASE}
          query={filters}
          page={filters.page}
          pageCount={result.pageCount}
          size={filters.size}
        />
      </div>
    </div>
  );
}
