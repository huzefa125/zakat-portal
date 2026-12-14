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
  type ListQuery,
} from "@/components/admin/data-table";
import { usd, when } from "@/components/admin/format";
import { StatusBadge, statusLabel } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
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
import {
  campaignOptions,
  donationStatuses,
  listDonations,
  parseDonationFilters,
  type DonationFilters,
} from "@/modules/admin";
import {
  CATEGORY_LABELS,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";

export const metadata: Metadata = { title: "Donations" };

export default function DonationsPage({
  searchParams,
}: PageProps<"/admin/donations">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
      <Donations searchParams={searchParams} />
    </Suspense>
  );
}

async function Donations({
  searchParams,
}: {
  searchParams: PageProps<"/admin/donations">["searchParams"];
}) {
  const filters = parseDonationFilters(await searchParams);
  const [result, campaigns] = await Promise.all([
    listDonations(filters),
    campaignOptions(),
  ]);
  const query: ListQuery & typeof filters = filters;
  const filtered = FILTER_KEYS.some((key) => filters[key]);
  const head = { basePath: BASE, query };

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <Filters filters={filters} campaigns={campaigns} />

      <ResultBar
        total={result.total}
        page={filters.page}
        size={filters.size}
        noun="donations"
      >
        <p>
          Paid in this view, after refunds:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {usd(result.paidCents)}
          </span>
        </p>
      </ResultBar>

      {result.rows.length === 0 ? (
        <EmptyState filtered={filtered} basePath={BASE} noun="donations" />
      ) : (
        <Table className="min-w-[56rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <SortableHead {...head} label="Date" column="date" first="desc" />
              <SortableHead {...head} label="Donor" column="donor" />
              <TableHead className="px-4">Campaign</TableHead>
              <SortableHead
                {...head}
                label="Amount"
                column="amount"
                first="desc"
                className="text-right"
              />
              <SortableHead {...head} label="Status" column="status" />
              <TableHead className="px-4">Receipt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((row) => (
              <TableRow key={row.id} className="hover:bg-row-hover">
                <TableCell className="px-4 align-top text-muted-foreground">
                  {when(row.createdAt)}
                </TableCell>
                <TableCell className="px-4 align-top">
                  <p className="font-medium">{row.donorName}</p>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    {row.email}
                    {row.isGuest && (
                      <Badge
                        variant="secondary"
                        className="h-4 px-1.5 text-[10px]"
                      >
                        Guest
                      </Badge>
                    )}
                  </p>
                </TableCell>
                <TableCell className="px-4 align-top">
                  {row.campaignTitle ?? (
                    <span className="text-muted-foreground">General fund</span>
                  )}
                  {row.category && (
                    <p className="text-xs text-muted-foreground">
                      {CATEGORY_LABELS[row.category]}
                    </p>
                  )}
                </TableCell>
                <TableCell className="px-4 text-right align-top tabular-nums">
                  <p className="font-medium">{usd(row.amountCents)}</p>
                  {row.feeCoveredCents > 0 && (
                    <p className="text-xs text-muted-foreground">
                      + {usd(row.feeCoveredCents)} fee
                    </p>
                  )}
                  {row.refundedCents > 0 && (
                    <p className="text-xs text-muted-foreground">
                      - {usd(row.refundedCents)} refunded
                    </p>
                  )}
                </TableCell>
                <TableCell className="px-4 align-top">
                  <StatusBadge status={row.status} />
                </TableCell>
                <TableCell className="px-4 align-top text-xs text-muted-foreground">
                  {row.receiptSentAt
                    ? "Sent"
                    : row.status === "PAID"
                      ? "Waiting"
                      : "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <TablePager
        basePath={BASE}
        query={query}
        page={filters.page}
        pageCount={result.pageCount}
        size={filters.size}
      />
    </div>
  );
}

const BASE = "/admin/donations";
const FILTER_KEYS = [
  "q",
  "status",
  "campaign",
  "category",
  "org",
  "from",
  "to",
  "type",
] as const;

/** A plain GET form: filters live in the URL, so a view can be bookmarked. */
function Filters({
  filters,
  campaigns,
}: {
  filters: DonationFilters;
  campaigns: { id: string; title: string; isActive: boolean }[];
}) {
  return (
    <FilterBar basePath={BASE} query={filters} keep={["org"]}>
      <SearchField value={filters.q} placeholder="Name, email or payment id" />
      <FilterField label="Status">
        <Select name="status" defaultValue={filters.status ?? "all"}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {donationStatuses.map((s) => (
              <SelectItem key={s} value={s}>
                {statusLabel(s)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterField>
      <FilterField label="Campaign">
        <Select name="campaign" defaultValue={filters.campaign ?? "all"}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All campaigns</SelectItem>
            <SelectItem value="general">General fund</SelectItem>
            {campaigns.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.title}
                {c.isActive ? "" : " (inactive)"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterField>
      <FilterField label="Zakat category">
        <Select name="category" defaultValue={filters.category ?? "all"}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {ZAKAT_CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
            <SelectItem value="none">Not chosen</SelectItem>
          </SelectContent>
        </Select>
      </FilterField>
      <FilterField label="From" htmlFor="from">
        <Input id="from" type="date" name="from" defaultValue={filters.from} />
      </FilterField>
      <FilterField label="To" htmlFor="to">
        <Input id="to" type="date" name="to" defaultValue={filters.to} />
      </FilterField>
      <FilterField label="Donor type">
        <Select name="type" defaultValue={filters.type ?? "all"}>
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All donors</SelectItem>
            <SelectItem value="guest">Guest</SelectItem>
            <SelectItem value="account">Account</SelectItem>
          </SelectContent>
        </Select>
      </FilterField>
    </FilterBar>
  );
}
