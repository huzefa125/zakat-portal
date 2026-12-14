"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { activeItem, AREAS, type Area } from "./nav";

/**
 * Thin top bar: collapse trigger and the current page's name. Reading the
 * path blocks prerendering on routes with unknown params, so the title sits
 * in Suspense with "Admin" as the fallback.
 */
export function AdminHeader({ area = "admin" }: { area?: Area }) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      <span className="text-lg font-semibold">
        <Suspense fallback={AREAS[area].label}>
          <PageTitle area={area} />
        </Suspense>
      </span>
    </header>
  );
}

function PageTitle({ area }: { area: Area }) {
  return activeItem(usePathname(), area)?.title ?? AREAS[area].label;
}
