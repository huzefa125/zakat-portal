import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { usd, when } from "@/components/admin/format";
import { Pager } from "@/components/admin/pager";
import { RoleBadge } from "@/components/admin/role-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { LIST_PAGE_SIZE, listUsers, parseUserFilters } from "@/modules/admin";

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
  const result = await listUsers(filters);
  const first = (filters.page - 1) * LIST_PAGE_SIZE + 1;
  const last = first + result.rows.length - 1;

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <form
        action="/admin/users"
        className="flex flex-wrap items-center gap-2 border-b p-4"
      >
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={filters.q}
            placeholder="Search name or email"
            className="pl-8"
          />
        </div>
        <Select name="role" defaultValue={filters.role ?? "all"}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All users</SelectItem>
            <SelectItem value="admins">Admins</SelectItem>
            <SelectItem value="donors">Donors</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" asChild>
          <Link href="/admin/users">Clear</Link>
        </Button>
        <Button type="submit">Apply</Button>
      </form>

      <p className="border-b px-4 py-2.5 text-sm text-muted-foreground">
        {result.total
          ? `${first.toLocaleString("en-US")}-${last.toLocaleString("en-US")} of ${result.total.toLocaleString("en-US")} users`
          : "No users match."}
      </p>

      {result.rows.length > 0 && (
        <Table className="min-w-[56rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <TableHead className="px-4">User</TableHead>
              <TableHead className="px-4">Role</TableHead>
              <TableHead className="px-4">Joined</TableHead>
              <TableHead className="px-4">Last login</TableHead>
              <TableHead className="px-4">Last IP</TableHead>
              <TableHead className="px-4 text-right">Devices</TableHead>
              <TableHead className="px-4 text-right">Given</TableHead>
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
                <TableCell className="px-4 text-right font-medium tabular-nums">
                  {u.givenCents ? usd(u.givenCents) : "-"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Pager
        basePath="/admin/users"
        params={filters}
        page={filters.page}
        pageCount={result.pageCount}
      />
    </div>
  );
}
