"use client";

import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { activeItem } from "./nav";

/**
 * Thin top bar: collapse trigger and the current page's name. Reading the
 * path blocks prerendering on routes with unknown params, so the title sits
 * in Suspense with "Admin" as the fallback.
 */
export function AdminHeader() {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      <span className="text-lg font-semibold">
        <Suspense fallback="Admin">
          <PageTitle />
        </Suspense>
      </span>
    </header>
  );
}

function PageTitle() {
  return activeItem(usePathname())?.title ?? "Admin";
}
