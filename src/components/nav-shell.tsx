"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "@/i18n/navigation";

/**
 * The sticky header. On the home page it starts see-through over the photo
 * hero (data-over), and turns solid white once the page scrolls.
 */
export function NavShell({ children }: { children: ReactNode }) {
  const home = usePathname() === "/";
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!home) return;
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [home]);

  const over = home && !scrolled;
  return (
    <header
      data-over={over || undefined}
      className="group/nav data-over:text-white sticky top-0 z-30 border-b border-black/5 bg-white/95 text-ink backdrop-blur-md transition-colors duration-300 data-over:border-transparent data-over:bg-transparent data-over:backdrop-blur-none"
    >
      {children}
    </header>
  );
}
