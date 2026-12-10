"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { activeItem, navItems } from "./nav";

/** Left navigation. Collapses to an icon rail from the header's trigger. */
export function AdminSidebar({
  nav,
  footer,
}: {
  nav: ReactNode;
  footer: ReactNode;
}) {
  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href="/admin">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background">
                  <Logo className="size-6" />
                </span>
                <span className="grid leading-tight">
                  <span className="truncate text-sm font-semibold">
                    Zakat Portal
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    Admin
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent>{nav}</SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>{footer}</SidebarFooter>
    </Sidebar>
  );
}

/**
 * The nav links; owner-only links are left out for staff. Reading the path
 * blocks prerendering on routes with unknown params, so the highlight sits in
 * Suspense; the fallback is the same list with nothing highlighted.
 */
export function NavLinks({ isOwner }: { isOwner: boolean }) {
  return (
    <Suspense fallback={<NavList isOwner={isOwner} />}>
      <ActiveNavList isOwner={isOwner} />
    </Suspense>
  );
}

function ActiveNavList({ isOwner }: { isOwner: boolean }) {
  const active = activeItem(usePathname())?.href;
  return <NavList isOwner={isOwner} active={active} />;
}

function NavList({ isOwner, active }: { isOwner: boolean; active?: string }) {
  return (
    <SidebarMenu className="gap-0.5">
      {navItems
        .filter((item) => isOwner || !item.ownerOnly)
        .map((item) => (
          <SidebarMenuItem key={item.href}>
            <SidebarMenuButton
              asChild
              tooltip={item.title}
              isActive={item.href === active}
              className="data-[active=true]:bg-sidebar-active data-[active=true]:font-medium data-[active=true]:text-sidebar-active-foreground"
            >
              <Link href={item.href}>
                <item.icon />
                <span>{item.title}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        ))}
    </SidebarMenu>
  );
}
