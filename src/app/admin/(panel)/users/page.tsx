import { UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { usd, when } from "@/components/admin/format";
import {
  EmptyState,
  FilterBar,
  FilterField,
  ResultBar,
  SearchField,
  SortableHead,
  TablePager,
} from "@/components/admin/data-table";
import { RoleBadge } from "@/components/admin/role-badge";
import { Badge } from "@/components/ui/badge";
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
import {
  can,
  currentAdmin,
  listUsers,
  parseUserFilters,
} from "@/modules/admin";

const BASE = "/admin/users";

export const metadata: Metadata = { title: "Users" };

export default function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  return (
    <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
      <Users searchParams={searchParams} />
    </Suspense>
  );
}

async function Users({
  searchParams,
}: {
  searchParams: PageProps<"/admin/users">["searchParams"];
}) {
  const filters = parseUserFilters(await searchParams);
  const [result, admin] = await Promise.all([
    listUsers(filters),
    currentAdmin(),
  ]);
  const filtered = Boolean(filters.q || filters.role || filters.verified);
  const head = { basePath: BASE, query: filters };

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <FilterBar basePath={BASE} query={filters}>
        <SearchField value={filters.q} placeholder="Name or email" />
        <FilterField label="Type">
          <Select name="role" defaultValue={filters.role ?? "all"}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All users</SelectItem>
              <SelectItem value="admins">Admins</SelectItem>
              <SelectItem value="donors">Donors</SelectItem>
              <SelectItem value="orgs">Organization logins</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Email">
          <Select name="verified" defaultValue={filters.verified ?? "all"}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Verified or not</SelectItem>
              <SelectItem value="yes">Verified</SelectItem>
              <SelectItem value="no">Not verified</SelectItem>
            </SelectContent>
          </Select>
        </FilterField>
      </FilterBar>

      <ResultBar
        total={result.total}
        page={filters.page}
        size={filters.size}
        noun="users"
      >
        {can(admin, "users.manage") && (
          <Button size="sm" asChild>
            <Link href="/admin/users/new">
              <UserPlus /> Add user
            </Link>
          </Button>
        )}
      </ResultBar>

      {result.rows.length === 0 ? (
        <EmptyState filtered={filtered} basePath={BASE} noun="users" />
      ) : (
        <Table className="min-w-[56rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <SortableHead {...head} label="User" column="name" />
              <TableHead className="px-4">Role</TableHead>
              <SortableHead
                {...head}
                label="Joined"
                column="joined"
                first="desc"
              />
              <TableHead className="px-4">Last login</TableHead>
              <TableHead className="px-4">Last IP</TableHead>
              <TableHead className="px-4 text-right">Devices</TableHead>
              {result.showGiving && (
                <TableHead className="px-4 text-right">Given</TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((u) => (
              <TableRow key={u.id} className="hover:bg-row-hover">
                <TableCell className="px-4">
                  <Link
                    href={`/admin/users/${u.id}`}
                    className="font-medium hover:underline"
                  >
                    {u.name}
                  </Link>
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    {u.email}
                    {!u.emailVerified && (
                      <Badge
                        variant="secondary"
                        className="h-4 px-1.5 text-[10px]"
                      >
                        Unverified
                      </Badge>
                    )}
                  </p>
                </TableCell>
                <TableCell className="px-4">
                  <RoleBadge role={u.role} />
                </TableCell>
                <TableCell className="px-4 text-muted-foreground">
                  {when(u.createdAt)}
                </TableCell>
                <TableCell className="px-4 text-muted-foreground">
                  {u.lastLoginAt ? when(u.lastLoginAt) : "Never"}
                </TableCell>
                <TableCell className="px-4 font-mono text-xs">
                  {u.lastIp ? (
                    <Link
                      href={`/admin/logins?q=${encodeURIComponent(u.lastIp)}`}
                      className="hover:underline"
                    >
                      {u.lastIp}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell className="px-4 text-right tabular-nums">
                  {u.activeSessions}
                </TableCell>
                {result.showGiving && (
                  <TableCell className="px-4 text-right font-medium tabular-nums">
                    {u.givenCents ? usd(u.givenCents) : "-"}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <TablePager
        basePath={BASE}
        query={filters}
        page={filters.page}
        pageCount={result.pageCount}
        size={filters.size}
      />
    </div>
  );
}
