import type { LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";

export type FilterTile = {
  key: string;
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
};

/**
 * Filter pills above a campaign list, in the shadcn style: a small icon and
 * a name in a rounded pill. The current one is filled green. Scrolls
 * sideways on phones.
 */
export function FilterTiles({
  label,
  tiles,
}: {
  label: string;
  tiles: FilterTile[];
}) {
  return (
    <nav
      aria-label={label}
      className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
    >
      {tiles.map(({ key, href, label, icon: Icon, active }) => (
        <Link
          key={key}
          href={href}
          aria-current={active ? "page" : undefined}
          className="aria-[current=page]:bg-emerald-deep aria-[current=page]:border-emerald-deep flex h-9 shrink-0 items-center gap-2 rounded-full border border-black/10 bg-white px-3.5 text-sm font-medium whitespace-nowrap text-black/70 shadow-sm transition hover:bg-black/[0.03] aria-[current=page]:text-white"
        >
          <Icon aria-hidden className="size-4" strokeWidth={1.9} />
          {label}
        </Link>
      ))}
    </nav>
  );
}
