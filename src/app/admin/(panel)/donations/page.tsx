import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { usd, when } from "@/components/admin/format";
import { StatusBadge, statusLabel } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  PAGE_SIZE,
  parseDonationFilters,
  type DonationFilters,
} from "@/modules/admin";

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
  const first = (filters.page - 1) * PAGE_SIZE + 1;
  const last = first + result.rows.length - 1;

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <Filters filters={filters} campaigns={campaigns} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-sm">
        <p className="text-muted-foreground">
          {result.total
            ? `${first.toLocaleString("en-US")}-${last.toLocaleString("en-US")} of ${result.total.toLocaleString("en-US")}`
            : "No donations match these filters."}
        </p>
        <p className="text-muted-foreground">
          Paid in this view, after refunds:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {usd(result.paidCents)}
          </span>
        </p>
      </div>

      {result.rows.length > 0 && (
        <Table className="min-w-[56rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <TableHead className="px-4">Date</TableHead>
              <TableHead className="px-4">Donor</TableHead>
              <TableHead className="px-4">Campaign</TableHead>
              <TableHead className="px-4 text-right">Amount</TableHead>
              <TableHead className="px-4">Status</TableHead>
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

      <Pagination filters={filters} pageCount={result.pageCount} />
    </div>
  );
}

/** A plain GET form: filters live in the URL, so a view can be bookmarked. */
function Filters({
  filters,
  campaigns,
}: {
  filters: DonationFilters;
  campaigns: { id: string; title: string; isActive: boolean }[];
}) {
  return (
    <form
      action="/admin/donations"
      className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-6"
    >
      <Field label="Search" htmlFor="q" className="lg:col-span-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="q"
            name="q"
            defaultValue={filters.q}
            placeholder="Name, email or payment id"
            className="pl-8"
          />
        </div>
      </Field>
      <Field label="Status">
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
      </Field>
      <Field label="Campaign">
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
      </Field>
      <Field label="From" htmlFor="from">
        <Input id="from" type="date" name="from" defaultValue={filters.from} />
      </Field>
      <Field label="To" htmlFor="to">
        <Input id="to" type="date" name="to" defaultValue={filters.to} />
      </Field>
      <Field label="Donor type">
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
      </Field>
      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-5 lg:justify-end">
        <Button variant="outline" asChild>
          <Link href="/admin/donations">Clear</Link>
        </Button>
        <Button type="submit">Apply filters</Button>
      </div>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  className = "",
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

function Pagination({
  filters,
  pageCount,
}: {
  filters: DonationFilters;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  const hrefFor = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (key !== "page" && value) params.set(key, String(value));
    }
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return `/admin/donations${query ? `?${query}` : ""}`;
  };
  const { page } = filters;
  return (
    <nav className="flex items-center justify-between border-t p-4 text-sm text-muted-foreground">
      <span>
        Page {page} of {pageCount}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" asChild>
          {page > 1 ? (
            <Link href={hrefFor(page - 1)}>
              <ChevronLeft /> Newer
            </Link>
          ) : (
            <span aria-disabled className="pointer-events-none opacity-50">
              <ChevronLeft /> Newer
            </span>
          )}
        </Button>
        <Button variant="outline" size="sm" asChild>
          {page < pageCount ? (
            <Link href={hrefFor(page + 1)}>
              Older <ChevronRight />
            </Link>
          ) : (
            <span aria-disabled className="pointer-events-none opacity-50">
              Older <ChevronRight />
            </span>
          )}
        </Button>
      </div>
    </nav>
  );
}
