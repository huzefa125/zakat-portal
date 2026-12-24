import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { usd, when } from "@/components/admin/format";
import { PayoutStatusBadge } from "@/components/admin/payout-status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "cn";
import {
  listPayouts,
  PAYOUT_FUND_LABELS,
  PAYOUT_VIEWS,
  toPayoutView,
  type PayoutView,
} from "@/modules/payouts";

export const metadata: Metadata = { title: "Payouts" };

export default function PayoutsPage({
  searchParams,
}: PageProps<"/admin/payouts">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Payouts searchParams={searchParams} />
    </Suspense>
  );
}

async function Payouts({
  searchParams,
}: Pick<PageProps<"/admin/payouts">, "searchParams">) {
  const view = toPayoutView((await searchParams).view);
  const { rows, counts } = await listPayouts(view);

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <nav className="flex flex-wrap gap-1 border-b px-3 py-2">
        {(Object.keys(PAYOUT_VIEWS) as PayoutView[]).map((key) => (
          <Link
            key={key}
            href={`/admin/payouts?view=${key}`}
            aria-current={key === view ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-row-hover",
              key === view
                ? "bg-surface-sunken font-medium"
                : "text-muted-foreground",
            )}
          >
            {PAYOUT_VIEWS[key].label}
            {key !== "all" && counts[key] > 0 && (
              <span className="ml-1.5 tabular-nums">{counts[key]}</span>
            )}
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="p-6 text-sm text-muted-foreground">No payouts here.</p>
      ) : (
        <Table className="min-w-[48rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <TableHead className="px-4">Requested</TableHead>
              <TableHead className="px-4">Organization</TableHead>
              <TableHead className="px-4">Fund</TableHead>
              <TableHead className="px-4 text-right">Amount</TableHead>
              <TableHead className="px-4">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id} className="relative hover:bg-row-hover">
                <TableCell className="px-4 text-muted-foreground">
                  {when(p.requestedAt)}
                </TableCell>
                <TableCell className="px-4">
                  <Link
                    href={`/admin/payouts/${p.id}`}
                    className="font-medium after:absolute after:inset-0"
                  >
                    {p.organization.name}
                  </Link>
                  <p className="max-w-80 truncate text-xs text-muted-foreground">
                    {p.purpose}
                  </p>
                </TableCell>
                <TableCell className="px-4">
                  {PAYOUT_FUND_LABELS[p.fund]}
                </TableCell>
                <TableCell className="px-4 text-right font-medium tabular-nums">
                  {usd(p.amountCents)}
                </TableCell>
                <TableCell className="px-4">
                  <PayoutStatusBadge status={p.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
