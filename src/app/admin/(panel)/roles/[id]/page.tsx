import { ArrowLeft, KeyRound, Trash2, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RoleForm } from "@/components/admin/role-form";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getRole } from "@/modules/admin";
import { deleteRoleAction, updateRoleAction } from "../actions";

export const metadata: Metadata = { title: "Role" };

export default function RolePage({
  params,
  searchParams,
}: PageProps<"/admin/roles/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/roles">
          <ArrowLeft /> All roles
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
        <Role params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Role({
  params,
  searchParams,
}: Pick<PageProps<"/admin/roles/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const [role, query] = await Promise.all([getRole(id), searchParams]);
  if (!role) notFound();
  return (
    <>
      {typeof query.error === "string" && (
        <p className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive">
          {query.error}
        </p>
      )}
      {query.saved === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">Saved.</p>
      )}
      <SectionCard icon={KeyRound} title={role.name}>
        <RoleForm
          action={updateRoleAction.bind(null, role.id)}
          role={role}
          submit="Save role"
        />
      </SectionCard>
      <SectionCard
        icon={Users}
        title={`People with this role (${role.users.length})`}
        bodyClassName="p-0"
      >
        {role.users.length ? (
          <ul>
            {role.users.map((u) => (
              <li key={u.id} className="border-b last:border-0">
                <Link
                  href={`/admin/users/${u.id}`}
                  className="flex flex-wrap gap-x-3 px-4 py-2.5 text-sm hover:bg-row-hover"
                >
                  <span className="font-medium">{u.name}</span>
                  <span className="text-muted-foreground">{u.email}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">
            Nobody yet. Give it to someone from their page under Users.
          </p>
        )}
      </SectionCard>
      <SectionCard icon={Trash2} title="Delete">
        {role.users.length ? (
          <p className="text-sm text-muted-foreground">
            Move everyone off this role before deleting it.
          </p>
        ) : (
          <form action={deleteRoleAction.bind(null, role.id)}>
            <Button type="submit" variant="destructive" size="sm">
              Delete role
            </Button>
          </form>
        )}
      </SectionCard>
    </>
  );
}
