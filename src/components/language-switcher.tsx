"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { localeNames, routing, type AppLocale } from "@/i18n/routing";

function changeLanguage(locale: string) {
  const { name, maxAge } = routing.localeCookie as {
    name: string;
    maxAge: number;
  };
  document.cookie = `${name}=${locale}; path=/; max-age=${maxAge}; samesite=lax`;
  // A full reload, so text, direction and fonts all change together.
  window.location.reload();
}

const icon = "fill-none stroke-current";

export function LanguageSwitcher() {
  const t = useTranslations("Nav");
  const current = useLocale() as AppLocale;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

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
    <div
      ref={root}
      className="relative normal-case"
      onBlur={(event) => {
        // Tabbing out of the menu closes it.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        aria-label={`${t("language")}: ${localeNames[current]}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        className="group-data-over/nav:hover:bg-white/10 group-data-over/nav:aria-expanded:bg-white/10 flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-none px-3 text-sm font-medium transition hover:bg-black/5 aria-expanded:bg-black/5"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`size-4 ${icon}`}
          strokeWidth="1.7"
        >
          <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" />
        </svg>
        <span>{localeNames[current]}</span>
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className={`size-3.5 transition ${open ? "rotate-180" : ""} ${icon}`}
          strokeWidth="2.5"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <ul
        id={menuId}
        hidden={!open}
        className="text-ink absolute end-0 top-full z-30 mt-2 w-44 rounded-none border border-black/5 bg-white p-1.5 shadow-[0_20px_50px_-15px_rgb(0_0_0/0.3)]"
      >
        {routing.locales.map((locale) => {
          const selected = locale === current;
          return (
            <li key={locale}>
              <button
                type="button"
                lang={locale}
                aria-current={selected || undefined}
                onClick={() =>
                  selected ? setOpen(false) : changeLanguage(locale)
                }
                className="hover:bg-brand-50 aria-[current]:bg-emerald flex w-full cursor-pointer items-center justify-between gap-3 rounded-none px-3.5 py-2.5 text-start text-sm font-semibold tracking-normal transition aria-[current]:text-white"
              >
                {/* Arabic script looks small at the Latin size. */}
                <span className={locale === "en" ? "" : "text-base"}>
                  {localeNames[locale]}
                </span>
                {selected && (
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className={`text-white size-4 ${icon}`}
                    strokeWidth="3"
                  >
                    <path d="m5 12 5 5 9-10" />
                  </svg>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
