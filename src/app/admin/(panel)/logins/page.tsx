import { Globe, KeyRound, ShieldAlert, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { device, when } from "@/components/admin/format";
import { LoginResult } from "@/components/admin/login-result";
import {
  EmptyState,
  FilterBar,
  FilterField,
  ResultBar,
  SearchField,
  SortableHead,
  TablePager,
} from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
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
import { cn } from "@/lib/utils";
import {
  ipSummary,
  listLogins,
  LOGIN_LOG_DAYS,
  loginStats,
  parseLoginFilters,
  type LoginFilters,
} from "@/modules/admin";

export const metadata: Metadata = { title: "Login log" };

const BASE = "/admin/logins";

export default function LoginsPage({
  searchParams,
}: PageProps<"/admin/logins">) {
  return (
    <div className="flex flex-col gap-4">
      <Suspense
        fallback={
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 rounded-xl" />
            ))}
          </div>
        }
      >
        <Stats />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
        <Log searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Stats() {
  const stats = await loginStats();
  const cards = [
    { label: "Sign-in attempts", value: stats.attempts, icon: KeyRound },
    { label: "Failed attempts", value: stats.failed, icon: ShieldAlert },
    { label: "Accounts signed in", value: stats.accounts, icon: Users },
    { label: "Different IPs", value: stats.ips, icon: Globe },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ label, value, icon: Icon }) => (
        <div key={label} className="rounded-xl border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">{label}</p>
            <Icon className="size-4 text-muted-foreground" />
          </div>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {value.toLocaleString("en-US")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">last 24 hours</p>
        </div>
      ))}
    </div>
  );
}

async function Log({
  searchParams,
}: {
  searchParams: PageProps<"/admin/logins">["searchParams"];
}) {
  const filters = parseLoginFilters(await searchParams);
  const tab = (view: LoginFilters["view"]) => {
    const query = new URLSearchParams();
    if (view === "ips") query.set("view", "ips");
    if (filters.q) query.set("q", filters.q);
    const text = query.toString();
    return `/admin/logins${text ? `?${text}` : ""}`;
  };

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 pt-3">
        {(
          [
            ["attempts", "All attempts"],
            ["ips", "By IP"],
          ] as const
        ).map(([view, label]) => (
          <Link
            key={view}
            href={tab(view)}
            className={cn(
              "-mb-px border-b-2 px-1 pb-2.5 text-sm transition-colors",
              filters.view === view
                ? "border-primary font-medium text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
        <span className="ml-auto pb-2.5 text-xs text-muted-foreground">
          Kept for {LOGIN_LOG_DAYS} days
        </span>
      </div>

      <FilterBar
        basePath={BASE}
        query={filters}
        keep={["view"]}
        className="lg:grid-cols-3"
      >
        <SearchField
          value={filters.q}
          placeholder="Email, or an exact IP address"
        />
        {filters.view === "attempts" && (
          <FilterField label="Result">
            <Select name="result" defaultValue={filters.result ?? "all"}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All results</SelectItem>
                <SelectItem value="success">Signed in</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
          </FilterField>
        )}
      </FilterBar>

      {filters.view === "ips" ? (
        <IpTable filters={filters} />
      ) : (
        <AttemptsTable filters={filters} />
      )}
    </div>
  );
}

async function AttemptsTable({ filters }: { filters: LoginFilters }) {
  const result = await listLogins(filters);
  const head = { basePath: BASE, query: filters };
  const bar = (
    <ResultBar
      total={result.total}
      page={filters.page}
      size={filters.size}
      noun="sign-in attempts"
    />
  );
  if (!result.rows.length)
    return (
      <>
        {bar}
        <EmptyState
          filtered={Boolean(filters.q || filters.result)}
          basePath={BASE}
          noun="sign-in attempts"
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
            <SortableHead {...head} label="Account" column="email" />
            <SortableHead {...head} label="Result" column="result" />
            <TableHead className="px-4">IP</TableHead>
            <TableHead className="px-4">Device</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {result.rows.map((e) => (
            <TableRow key={e.id} className="hover:bg-row-hover">
              <TableCell className="px-4 text-muted-foreground">
                {when(e.createdAt)}
              </TableCell>
              <TableCell className="px-4">
                {e.user ? (
                  <Link
                    href={`/admin/users/${e.user.id}`}
                    className="font-medium hover:underline"
                  >
                    {e.user.name}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">No account</span>
                )}
                <p className="text-xs text-muted-foreground">{e.email}</p>
              </TableCell>
              <TableCell className="px-4">
                <LoginResult success={e.success} reason={e.reason} />
              </TableCell>
              <TableCell className="px-4 font-mono text-xs">
                {e.ipAddress ? (
                  <Link
                    href={`/admin/logins?q=${encodeURIComponent(e.ipAddress)}`}
                    className="hover:underline"
                  >
                    {e.ipAddress}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">-</span>
                )}
              </TableCell>
              <TableCell className="px-4 text-muted-foreground">
                {device(e.userAgent)}
              </TableCell>
            </TableRow>
          ))}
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

async function IpTable({ filters }: { filters: LoginFilters }) {
  const rows = await ipSummary(filters.q, filters);
  const head = { basePath: BASE, query: filters };
  if (!rows.length)
    return (
      <EmptyState
        filtered={Boolean(filters.q)}
        basePath={`${BASE}?view=ips`}
        noun="IP addresses"
      />
    );
  return (
    <>
      <p className="border-b px-4 py-2.5 text-sm text-muted-foreground">
        {rows.length} IP addresses
        {rows.length === 200 ? " (the 200 with the most failures)" : ""}
      </p>
      <Table className="min-w-[48rem]">
        <TableHeader className="bg-surface-sunken">
          <TableRow>
            <TableHead className="px-4">IP address</TableHead>
            <SortableHead
              {...head}
              label="Attempts"
              column="attempts"
              first="desc"
              className="text-right"
            />
            <SortableHead
              {...head}
              label="Failed"
              column="failures"
              first="desc"
              className="text-right"
            />
            <SortableHead
              {...head}
              label="Emails tried"
              column="accounts"
              first="desc"
              className="text-right"
            />
            <TableHead className="px-4">First seen</TableHead>
            <SortableHead
              {...head}
              label="Last seen"
              column="lastSeen"
              first="desc"
            />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            // Many failures, or one address trying many accounts, looks like guessing.
            const suspicious = r.failures >= 5 || r.accounts >= 4;
            return (
              <TableRow key={r.ip} className="hover:bg-row-hover">
                <TableCell className="px-4">
                  <span className="flex items-center gap-2">
                    <Link
                      href={`/admin/logins?q=${encodeURIComponent(r.ip)}`}
                      className="font-mono text-xs hover:underline"
                    >
                      {r.ip}
                    </Link>
                    {suspicious && (
                      <Badge variant="destructive">Suspicious</Badge>
                    )}
                  </span>
                </TableCell>
                <TableCell className="px-4 text-right tabular-nums">
                  {r.attempts}
                </TableCell>
                <TableCell className="px-4 text-right tabular-nums">
                  {r.failures}
                </TableCell>
                <TableCell className="px-4 text-right tabular-nums">
                  {r.accounts}
                </TableCell>
                <TableCell className="px-4 text-muted-foreground">
                  {when(r.firstSeen)}
                </TableCell>
                <TableCell className="px-4 text-muted-foreground">
                  {when(r.lastSeen)}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </>
  );
}
