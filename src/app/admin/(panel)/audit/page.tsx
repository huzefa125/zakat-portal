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
import { when } from "@/components/admin/format";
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
  AUDIT_ACTIONS,
  listAudit,
  parseAuditFilters,
  type AuditFilters,
} from "@/modules/admin";

export const metadata: Metadata = { title: "Audit log" };

const BASE = "/admin/audit";

/** Where an entry's record can be opened, by the first part of its action. */
const LINKS: Record<string, string> = {
  campaign: "/admin/campaigns/",
  campaignType: "/admin/campaign-types/",
  organization: "/admin/organizations/",
  role: "/admin/roles/",
  user: "/admin/users/",
};

export default function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
      <Log searchParams={searchParams} />
    </Suspense>
  );
}

async function Log({
  searchParams,
}: {
  searchParams: PageProps<"/admin/audit">["searchParams"];
}) {
  const filters = parseAuditFilters(await searchParams);
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="border-b px-4 py-3">
        <p className="text-sm text-muted-foreground">
          Every change made in the admin panel: who did it, to which record, and
          from where. Entries are never edited or deleted.
        </p>
      </div>
      <FilterBar basePath={BASE} query={filters} className="lg:grid-cols-3">
        <SearchField
          value={filters.q}
          placeholder="Admin email, or an exact record ID"
        />
      </FilterBar>
      <Entries filters={filters} />
    </div>
  );
}

async function Entries({ filters }: { filters: AuditFilters }) {
  const result = await listAudit(filters);
  const head = { basePath: BASE, query: filters };
  const bar = (
    <ResultBar
      total={result.total}
      page={filters.page}
      size={filters.size}
      noun="changes"
    />
  );
  if (!result.rows.length)
    return (
      <>
        {bar}
        <EmptyState
          filtered={Boolean(filters.q)}
          basePath={BASE}
          noun="changes"
        />
      </>
    );
  return (
    <>
      {bar}
      <Table className="min-w-[52rem]">
        <TableHeader className="bg-surface-sunken">
          <TableRow>
            <SortableHead {...head} label="When" column="time" first="desc" />
            <SortableHead {...head} label="Admin" column="admin" />
            <SortableHead {...head} label="Change" column="action" />
            <TableHead className="px-4">Record</TableHead>
            <TableHead className="px-4">IP</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.map((e) => {
            const area = e.action.split(".")[0];
            const href =
              e.targetId && LINKS[area] && !e.action.endsWith(".delete")
                ? `${LINKS[area]}${e.targetId}`
                : null;
            return (
              <TableRow key={e.id} className="hover:bg-row-hover">
                <TableCell className="px-4 text-muted-foreground">
                  {when(e.createdAt)}
                </TableCell>
                <TableCell className="px-4">
                  {e.userId ? (
                    <Link
                      href={`/admin/users/${e.userId}`}
                      className="hover:underline"
                    >
                      {e.userEmail}
                    </Link>
                  ) : (
                    e.userEmail
                  )}
                </TableCell>
                <TableCell className="px-4">
                  {AUDIT_ACTIONS[e.action as keyof typeof AUDIT_ACTIONS] ??
                    e.action}
                  {e.details ? (
                    <p className="max-w-md truncate text-xs text-muted-foreground">
                      {JSON.stringify(e.details)}
                    </p>
                  ) : null}
                </TableCell>
                <TableCell className="px-4 font-mono text-xs">
                  {href ? (
                    <Link href={href} className="hover:underline">
                      {e.targetId}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">
                      {e.targetId ?? "-"}
                    </span>
                  )}
                </TableCell>
                <TableCell className="px-4 font-mono text-xs text-muted-foreground">
                  {e.ipAddress ?? "-"}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <TablePager
        basePath={BASE}
        query={filters}
        page={filters.page}
        pageCount={result.pageCount}
        size={filters.size}
      />
    </>
  );
}
