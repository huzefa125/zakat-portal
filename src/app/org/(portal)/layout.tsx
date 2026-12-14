import type { CSSProperties } from "react";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminSidebar, NavLinks } from "@/components/admin/admin-sidebar";
import { UserMenu } from "@/components/admin/user-menu";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/db";
import { currentOrgUser } from "@/modules/orgs";

/** The admin panel's shell, with the organization's own links. */
export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider style={{ "--sidebar-width": "13rem" } as CSSProperties}>
      <AdminSidebar
        area="org"
        nav={<NavLinks area="org" />}
        footer={
          <Suspense fallback={<Skeleton className="h-12 w-full" />}>
            <OrgUserMenu />
          </Suspense>
        }
      />
      <SidebarInset className="overflow-hidden md:border-t md:border-l md:border-border md:rounded-tl-xl">
        <AdminHeader area="org" />
        <main className="thin-scrollbar flex-1 overflow-auto bg-surface-sunken">
          <div className="mx-auto w-full max-w-6xl p-4 md:p-6">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function OrgUserMenu() {
  const user = await currentOrgUser();
  if (!user) return null;
  const org = user.organizationId
    ? await db().organization.findUnique({
        where: { id: user.organizationId },
        select: { name: true },
      })
    : null;
  return (
    <UserMenu
      name={user.name}
      email={user.email}
      role={org?.name ?? "New organization"}
      signedOut="/org/login"
    />
  );
}
