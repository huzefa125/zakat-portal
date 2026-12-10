import {
  ArrowLeft,
  HandCoins,
  History,
  LogOut,
  MonitorSmartphone,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { device, usd, when } from "@/components/admin/format";
import { LoginResult } from "@/components/admin/login-result";
import { RoleBadge } from "@/components/admin/role-badge";
import { SectionCard } from "@/components/admin/section-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { Badge } from "@/components/ui/badge";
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
import { userDetail, type UserDetail } from "@/modules/admin";
import { signOutDevice, signOutEverywhere } from "./actions";

export const metadata: Metadata = { title: "User" };

export default function UserPage({ params }: PageProps<"/admin/users/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/users">
          <ArrowLeft /> All users
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
        <User params={params} />
      </Suspense>
    </div>
  );
}

async function User({
  params,
}: {
  params: PageProps<"/admin/users/[id]">["params"];
}) {
  const { id } = await params;
  const user = await userDetail(id);
  if (!user) notFound();
  const lastLogin = user.loginEvents.find((e) => e.success);

  const facts = [
    { label: "Joined", value: when(user.createdAt) },
    {
      label: "Last login",
      value: lastLogin ? when(lastLogin.createdAt) : "Never",
    },
    { label: "Given", value: `${usd(user.givenCents)} in ${user.gifts} gifts` },
    { label: "IPs used", value: user.distinctIps.toLocaleString("en-US") },
    {
      label: "Failed logins, 30 days",
      value: user.failed30.toLocaleString("en-US"),
    },
  ];

  return (
    <>
      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{user.name}</h1>
          <RoleBadge role={user.adminRole} />
          {!user.emailVerified && <Badge variant="secondary">Unverified</Badge>}
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">{user.email}</p>
        <dl className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-3 lg:grid-cols-5">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="mt-0.5 text-sm font-medium">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Devices user={user} />

      <SectionCard icon={History} title="Login history" bodyClassName="p-0">
        {user.loginEvents.length ? (
          <Table>
            <TableHeader className="bg-surface-sunken">
              <TableRow>
                <TableHead className="px-4">When</TableHead>
                <TableHead className="px-4">Result</TableHead>
                <TableHead className="px-4">IP</TableHead>
                <TableHead className="px-4">Device</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {user.loginEvents.map((e) => (
                <TableRow key={e.id} className="hover:bg-row-hover">
                  <TableCell className="px-4 text-muted-foreground">
                    {when(e.createdAt)}
                  </TableCell>
                  <TableCell className="px-4">
                    <LoginResult success={e.success} reason={e.reason} />
                  </TableCell>
                  <TableCell className="px-4 font-mono text-xs">
                    <IpLink ip={e.ipAddress} />
                  </TableCell>
                  <TableCell className="px-4 text-muted-foreground">
                    {device(e.userAgent)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">
            No sign-ins recorded yet.
          </p>
        )}
      </SectionCard>

      <SectionCard
        icon={HandCoins}
        title="Latest donations"
        bodyClassName="p-0"
      >
        {user.donations.length ? (
          <ul>
            {user.donations.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-3 text-sm last:border-0"
              >
                <span className="flex-1 truncate">{d.campaignTitle}</span>
                <span className="text-xs text-muted-foreground">
                  {when(d.createdAt)}
                </span>
                <StatusBadge status={d.status} />
                <span className="w-24 text-right font-medium tabular-nums">
                  {usd(d.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">No donations.</p>
        )}
      </SectionCard>
    </>
  );
}

function Devices({ user }: { user: UserDetail }) {
  return (
    <SectionCard
      icon={MonitorSmartphone}
      title={`Signed in now (${user.sessions.length})`}
      bodyClassName="p-0"
      action={
        user.sessions.length > 0 && (
          <form action={signOutEverywhere.bind(null, user.id)}>
            <Button type="submit" variant="outline" size="sm">
              <LogOut /> Sign out everywhere
            </Button>
          </form>
        )
      }
    >
      {user.sessions.length ? (
        <ul>
          {user.sessions.map((s) => (
            <li
              key={s.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-3 text-sm last:border-0"
            >
              <div className="min-w-48 flex-1">
                <p className="flex items-center gap-2 font-medium">
                  {device(s.userAgent)}
                  {s.id === user.viewerSessionId && (
                    <Badge variant="outline">This device</Badge>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  Signed in {when(s.createdAt)}, last active {when(s.updatedAt)}
                </p>
              </div>
              <span className="font-mono text-xs">
                <IpLink ip={s.ipAddress} />
              </span>
              <form action={signOutDevice.bind(null, user.id, s.id)}>
                <Button type="submit" variant="ghost" size="sm">
                  Sign out
                </Button>
              </form>
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-4 text-sm text-muted-foreground">
          Not signed in on any device.
        </p>
      )}
      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        A signed-out device can keep working for up to 5 minutes, until its
        session cookie is checked again.
      </p>
    </SectionCard>
  );
}

function IpLink({ ip }: { ip: string | null }) {
  if (!ip) return <span className="text-muted-foreground">-</span>;
  return (
    <Link
      href={`/admin/logins?q=${encodeURIComponent(ip)}`}
      className="hover:underline"
    >
      {ip}
    </Link>
  );
}
