import { KeyRound, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { RoleForm } from "@/components/admin/role-form";
import { SectionCard } from "@/components/admin/section-card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { listRoles, PERMISSION_AREAS } from "@/modules/admin";
import { createRoleAction } from "./actions";

export const metadata: Metadata = { title: "Roles" };

export default function RolesPage({ searchParams }: PageProps<"/admin/roles">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Roles searchParams={searchParams} />
    </Suspense>
  );
}

/** "Campaigns: manage" style labels for a role's permissions. */
function summary(permissions: string[]) {
  return PERMISSION_AREAS.flatMap((a) =>
    a.manage && permissions.includes(a.manage.permission)
      ? [`${a.label}: manage`]
      : permissions.includes(a.view.permission)
        ? [`${a.label}: view`]
        : [],
  );
}

async function Roles({
  searchParams,
}: Pick<PageProps<"/admin/roles">, "searchParams">) {
  const [roles, query] = await Promise.all([listRoles(), searchParams]);
  return (
    <div className="flex flex-col gap-4">
      {typeof query.error === "string" && (
        <p className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {query.error}
        </p>
      )}
      <SectionCard
        icon={KeyRound}
        title={`Roles (${roles.length})`}
        bodyClassName="p-0"
      >
        <ul>
          <li className="flex flex-wrap items-center gap-2 border-b px-4 py-3 text-sm">
            <span className="font-medium">Super admin</span>
            <Badge>Everything</Badge>
            <span className="text-xs text-muted-foreground">
              Set from the server with npm run admin:grant.
            </span>
          </li>
          {roles.map((r) => (
            <li key={r.id} className="border-b last:border-0">
              <Link
                href={`/admin/roles/${r.id}`}
                className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm transition-colors hover:bg-row-hover"
              >
                <span className="font-medium">{r.name}</span>
                {summary(r.permissions).map((p) => (
                  <Badge key={p} variant="outline">
                    {p}
                  </Badge>
                ))}
                {!r.permissions.length && (
                  <span className="text-xs text-muted-foreground">
                    Dashboard only
                  </span>
                )}
                <span className="ml-auto text-xs text-muted-foreground">
                  {r.users} {r.users === 1 ? "person" : "people"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </SectionCard>
      <SectionCard icon={Plus} title="New role">
        <RoleForm action={createRoleAction} submit="Create role" />
      </SectionCard>
    </div>
  );
}
