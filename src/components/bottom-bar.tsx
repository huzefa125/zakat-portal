"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * A bar pinned to the bottom of the screen on phones. Drawn straight into
 * <body>: inside a section that slides in as it scrolls into view, a fixed
 * bar would stick to the section instead of the screen.
 * Only rendered after the page is running, so document is there.
 */
export function BottomBar({
  children,
  hideFrom = "sm",
}: {
  children: ReactNode;
  /** The screen width from which the bar is not needed. */
  hideFrom?: "sm" | "lg";
}) {
  return createPortal(
    <div
      className={`slide-up fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-black/10 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-12px_30px_-20px_rgb(0_0_0/0.4)] backdrop-blur ${hideFrom === "lg" ? "lg:hidden" : "sm:hidden"}`}
    >
      {children}
    </div>,
    document.body,
  );
}
