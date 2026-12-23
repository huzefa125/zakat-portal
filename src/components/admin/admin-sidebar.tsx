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
import { activeItem, AREAS, type Area } from "./nav";

/** Left navigation. Collapses to an icon rail from the header's trigger. */
export function AdminSidebar({
  nav,
  footer,
  area = "admin",
}: {
  nav: ReactNode;
  footer: ReactNode;
  area?: Area;
}) {
  return (
    <Sidebar collapsible="icon" className="border-r-0">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild>
              <Link href={AREAS[area].home}>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-background">
                  <Logo className="size-6" />
                </span>
                <span className="grid leading-tight">
                  <span className="truncate text-sm font-semibold">
                    The Hope Good
                  </span>
                  <span className="truncate text-xs text-muted-foreground">
                    {AREAS[area].label}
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
 * The nav links. `visible` lists the hrefs this admin may open (the server
 * works it out from their permissions); without it every link shows, as in
 * the organization portal. Reading the path blocks prerendering on routes
 * with unknown params, so the highlight sits in Suspense; the fallback is the
 * same list with nothing highlighted.
 */
export function NavLinks({
  visible,
  area = "admin",
}: {
  visible?: readonly string[];
  area?: Area;
}) {
  return (
    <Suspense fallback={<NavList visible={visible} area={area} />}>
      <ActiveNavList visible={visible} area={area} />
    </Suspense>
  );
}

function ActiveNavList({
  visible,
  area,
}: {
  visible?: readonly string[];
  area: Area;
}) {
  const active = activeItem(usePathname(), area)?.href;
  return <NavList visible={visible} area={area} active={active} />;
}

function NavList({
  visible,
  area,
  active,
}: {
  visible?: readonly string[];
  area: Area;
  active?: string;
}) {
  return (
    <SidebarMenu className="gap-0.5">
      {AREAS[area].items
        .filter((item) => !visible || visible.includes(item.href))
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
