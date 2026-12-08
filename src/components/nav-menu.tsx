"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { AccountLink } from "./account-link";
import { NavLinks } from "./nav-links";

/** On smaller screens: the two-line menu button and the panel it opens. */
export function NavMenu() {
  const t = useTranslations("Nav");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Closes on a click elsewhere or on Escape.
  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={open ? t("close") : t("menu")}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="flex size-11 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-none transition hover:bg-black/5 group-data-over/nav:hover:bg-white/10"
      >
        <span
          className={`h-0.5 w-6 rounded-full bg-current transition ${open ? "translate-y-1 rotate-45" : ""}`}
        />
        <span
          className={`h-0.5 w-6 rounded-full bg-current transition ${open ? "-translate-y-1 -rotate-45" : ""}`}
        />
      </button>

      <div
        id={panelId}
        hidden={!open}
        // Following a link closes the panel.
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("a")) setOpen(false);
        }}
        className="text-ink absolute end-0 top-full z-30 mt-3 w-72 rounded-none border border-black/5 bg-white p-2 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"
      >
        <nav className="flex flex-col">
          <NavLinks stacked />
        </nav>
        <div className="flex items-center justify-between gap-3 mt-2 border-t border-black/5 px-4 pt-3 pb-1 md:hidden">
          <AccountLink />
          <Link href="/donate" className="btn-primary px-5 py-2 sm:hidden">
            {t("donate")}
          </Link>
        </div>
      </div>
    </div>
  );
}
