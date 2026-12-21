import {
  ArrowLeft,
  HandCoins,
  KeyRound,
  History,
  LogOut,
  MonitorSmartphone,
  Send,
} from "lucide-react";
import { FormSelect } from "@/components/form-select";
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
import {
  can,
  currentAdmin,
  roleChoices,
  userDetail,
  type AdminUser,
  type UserDetail,
} from "@/modules/admin";
import {
  resendInviteAction,
  setRoleAction,
  signOutDevice,
  signOutEverywhere,
} from "./actions";

export const metadata: Metadata = { title: "User" };

export default function UserPage({
  params,
  searchParams,
}: PageProps<"/admin/users/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/users">
          <ArrowLeft /> All users
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
        <User params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function User({
  params,
  searchParams,
}: Pick<PageProps<"/admin/users/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const [user, admin, query] = await Promise.all([
    userDetail(id),
    currentAdmin(),
    searchParams,
  ]);
  if (!user) notFound();
  const roles = can(admin, "super") ? await roleChoices() : null;
  const lastLogin = user.loginEvents.find((e) => e.success);

  const facts = [
    { label: "Joined", value: when(user.createdAt) },
    {
      label: "Last login",
      value: lastLogin ? when(lastLogin.createdAt) : "Never",
    },
    ...(user.showGiving
      ? [
          {
            label: "Given",
            value: `${usd(user.givenCents)} in ${user.gifts} gifts`,
          },
        ]
      : []),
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
          <RoleBadge
            role={user.isSuperAdmin ? "Super admin" : (user.role?.name ?? null)}
          />
          {!user.emailVerified && <Badge variant="secondary">Unverified</Badge>}
          {!user.hasPassword && (
            <Badge variant="secondary">Invited, no password yet</Badge>
          )}
        </div>
        <p className="mt-0.5 text-sm text-muted-foreground">{user.email}</p>
        {!user.hasPassword && can(admin, "users.manage") && (
          <form
            action={resendInviteAction.bind(null, user.id)}
            className="mt-3 flex flex-wrap items-center gap-3"
          >
            <Button type="submit" size="sm" variant="outline">
              <Send /> Resend invite
            </Button>
            <span className="text-xs text-muted-foreground">
              The link in the invite email works for one hour.
            </span>
          </form>
        )}
        <dl className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-3 lg:grid-cols-5">
          {facts.map((f) => (
            <div key={f.label}>
              <dt className="text-xs text-muted-foreground">{f.label}</dt>
              <dd className="mt-0.5 text-sm font-medium">{f.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {query.invited === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">
          Invite sent to {user.email}. They choose their own password from the
          link in that email.
        </p>
      )}

      {typeof query.error === "string" && (
        <p className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {query.error}
        </p>
      )}

      {roles && <Access user={user} roles={roles} admin={admin} />}

      <Devices user={user} manage={user.canSignOut} />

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

      {user.showGiving && (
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
      )}
    </>
  );
}

/** Super admins give a role here, or take admin access away. */
function Access({
  user,
  roles,
  admin,
}: {
  user: UserDetail;
  roles: { id: string; name: string }[];
  admin: AdminUser | null;
}) {
  const fixed = user.isSuperAdmin
    ? "Super admin. For safety this is changed by your developer, not here."
    : user.id === admin?.id
      ? "This is you. Another super admin can change your access."
      : user.orgMember
        ? `This login belongs to ${user.orgMember.organization.name}, so it can't be an admin.`
        : null;
  return (
    <SectionCard icon={KeyRound} title="Admin access">
      {fixed ? (
        <p className="text-sm text-muted-foreground">{fixed}</p>
      ) : (
        <form
          action={setRoleAction.bind(null, user.id)}
          className="flex flex-wrap items-end gap-3"
        >
          <label className="flex min-w-56 flex-col gap-1.5 text-sm font-medium">
            Role
            <FormSelect
              name="roleId"
              aria-label="Admin role"
              defaultValue={user.roleId ?? ""}
              className="font-normal"
              options={[
                { value: "", label: "No admin access (donor)" },
                ...roles.map((r) => ({ value: r.id, label: r.name })),
              ]}
            />
          </label>
          <Button type="submit" size="sm">
            Save access
          </Button>
          <Link
            href="/admin/roles"
            className="text-sm text-muted-foreground hover:underline"
          >
            Edit roles
          </Link>
        </form>
      )}
    </SectionCard>
  );
}

function Devices({ user, manage }: { user: UserDetail; manage: boolean }) {
  return (
    <SectionCard
      icon={MonitorSmartphone}
      title={`Signed in now (${user.sessions.length})`}
      bodyClassName="p-0"
      action={
        manage &&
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
              {manage && (
                <form action={signOutDevice.bind(null, user.id, s.id)}>
                  <Button type="submit" variant="ghost" size="sm">
                    Sign out
                  </Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="p-4 text-sm text-muted-foreground">
          Not signed in on any device.
        </p>
      )}
      <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
        A signed-out device stops working at once.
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
