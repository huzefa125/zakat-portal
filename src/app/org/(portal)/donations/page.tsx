import type { Metadata } from "next";
import { Suspense } from "react";
import {
  EmptyState,
  FilterBar,
  FilterField,
  ResultBar,
  SearchField,
  SortableHead,
  TablePager,
} from "@/components/admin/data-table";
import { usd, when } from "@/components/admin/format";
import { SectionCard } from "@/components/admin/section-card";
import { Input } from "@/components/ui/input";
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
import { orgDonations, parseOrgDonationFilters } from "@/modules/orgs";

export const metadata: Metadata = { title: "Donations" };

const BASE = "/org/donations";

type Search = Promise<Record<string, string | string[] | undefined>>;

export default function DonationsPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Donations searchParams={searchParams} />
    </Suspense>
  );
}

async function Donations({ searchParams }: { searchParams: Search }) {
  const filters = parseOrgDonationFilters(await searchParams);
  const result = await orgDonations(filters);
  const head = { basePath: BASE, query: filters };
  const filtered = Boolean(
    filters.q || filters.campaign || filters.from || filters.to,
  );
  return (
    <SectionCard title="Donations" bodyClassName="p-0">
      <FilterBar basePath={BASE} query={filters}>
        <SearchField value={filters.q} placeholder="Donor name" />
        <FilterField label="Campaign">
          <Select name="campaign" defaultValue={filters.campaign ?? "all"}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All campaigns</SelectItem>
              {result.campaigns.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="From" htmlFor="from">
          <Input
            id="from"
            type="date"
            name="from"
            defaultValue={filters.from}
          />
        </FilterField>
        <FilterField label="To" htmlFor="to">
          <Input id="to" type="date" name="to" defaultValue={filters.to} />
        </FilterField>
      </FilterBar>
      <ResultBar
        total={result.total}
        page={filters.page}
        size={filters.size}
        noun="donations"
      />
      {result.rows.length ? (
        <Table className="min-w-[36rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <SortableHead {...head} label="Date" column="date" first="desc" />
              <SortableHead {...head} label="Donor" column="donor" />
              <TableHead className="px-4">Campaign</TableHead>
              <SortableHead
                {...head}
                label="Gift"
                column="amount"
                first="desc"
                className="text-right"
              />
              <TableHead className="px-4 text-right">You receive</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="px-4">
                  {d.paidAt ? when(d.paidAt) : "-"}
                </TableCell>
                <TableCell className="px-4">{d.donorName}</TableCell>
                <TableCell className="px-4">{d.campaign}</TableCell>
                <TableCell className="px-4 text-right tabular-nums">
                  {usd(d.amountCents)}
                  {d.status !== "PAID" && (
                    <span className="block text-xs text-muted-foreground">
                      {d.status.toLowerCase()}
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-4 text-right tabular-nums">
                  {usd(d.receivesCents)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : (
        <EmptyState filtered={filtered} basePath={BASE} noun="donations" />
      )}
      <TablePager
        basePath={BASE}
        query={filters}
        page={filters.page}
        pageCount={result.pageCount}
        size={filters.size}
      />
    </SectionCard>
  );
}
