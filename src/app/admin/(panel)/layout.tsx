import type { CSSProperties } from "react";
import { Suspense } from "react";
import { AdminHeader } from "@/components/admin/admin-header";
import { AdminSidebar, NavLinks } from "@/components/admin/admin-sidebar";
import { UserMenu } from "@/components/admin/user-menu";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { navItems } from "@/components/admin/nav";
import { can, currentAdmin } from "@/modules/admin";

/**
 * Sidebar, top bar and content panel around every admin page except login,
 * after the EP CRM shell: the panel has a rounded top-left corner only.
 */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <SidebarProvider style={{ "--sidebar-width": "13rem" } as CSSProperties}>
      <AdminSidebar
        nav={
          <Suspense fallback={<NavLinks visible={["/admin"]} />}>
            <RoleNav />
          </Suspense>
        }
        footer={
          <Suspense fallback={<Skeleton className="h-12 w-full" />}>
            <AdminUser />
          </Suspense>
        }
      />
      <SidebarInset className="overflow-hidden md:border-t md:border-l md:border-border md:rounded-tl-xl">
        <AdminHeader />
        <main className="thin-scrollbar flex-1 overflow-auto bg-surface-sunken">
          <div className="mx-auto w-full max-w-7xl p-4 md:p-6">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function AdminUser() {
  const admin = await currentAdmin();
  if (!admin) return null;
  return (
    <UserMenu name={admin.name} email={admin.email} role={admin.roleName} />
  );
}

async function RoleNav() {
  const admin = await currentAdmin();
  const visible = navItems
    .filter((item) => !item.need || can(admin, item.need))
    .map((item) => item.href);
  return <NavLinks visible={visible} />;
}
