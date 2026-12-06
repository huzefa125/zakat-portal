"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { localeNames, routing, type AppLocale } from "@/i18n/routing";
import { AccountLink } from "./account-link";
import { changeLanguage } from "./language-switcher";
import { NavLinks } from "./nav-links";

/** The two-line menu button and the panel it opens. */
export function NavMenu() {
  const t = useTranslations("Nav");
  const current = useLocale() as AppLocale;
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
        className="flex size-11 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-full transition hover:bg-black/5"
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
        className="absolute end-0 top-full z-30 mt-3 w-72 rounded-3xl border border-black/5 bg-white p-3 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.35)]"
      >
        <nav className="flex flex-col md:hidden">
          <NavLinks stacked />
        </nav>
        <div className="flex items-center justify-between gap-3 px-4 py-3 max-md:mt-2 max-md:border-t max-md:border-black/5">
          <AccountLink />
          <Link href="/donate" className="btn-primary px-5 py-2 sm:hidden">
            {t("donate")}
          </Link>
        </div>
        <div className="border-t border-black/5 px-4 pt-3 pb-1">
          <p className="text-xs text-black/50">{t("language")}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {routing.locales.map((locale) => {
              const selected = locale === current;
              return (
                <button
                  key={locale}
                  type="button"
                  lang={locale}
                  aria-pressed={selected}
                  onClick={() => !selected && changeLanguage(locale)}
                  className="aria-pressed:bg-forest cursor-pointer rounded-full border border-black/10 px-3.5 py-1.5 text-sm transition hover:border-black/30 aria-pressed:border-transparent aria-pressed:text-white"
                >
                  {localeNames[locale]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
