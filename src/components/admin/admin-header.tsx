"use client";

import { usePathname } from "next/navigation";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { activeItem } from "./nav";

/** Thin top bar: collapse trigger and the current page's name. */
export function AdminHeader() {
  const pathname = usePathname();
  const title = activeItem(pathname)?.title ?? "Admin";
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b bg-background px-4">
      <SidebarTrigger className="-ml-1" />
      <span className="text-lg font-semibold">{title}</span>
    </header>
  );
}
