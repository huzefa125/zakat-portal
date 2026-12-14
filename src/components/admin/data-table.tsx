import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, type SortDir } from "@/lib/list-params";

/**
 * The standard parts of every list page: a filter bar, sortable column
 * headers, a result count and a pager. Everything lives in the URL.
 */

/** The current view's query: filters plus sort, dir, page and size. */
export type ListQuery = Record<string, string | number | null | undefined>;

/** A link to the same list with some query values changed. */
export function listHref(
  basePath: string,
  query: ListQuery,
  changes: ListQuery = {},
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, ...changes })) {
    if (value === undefined || value === null || value === "") continue;
    // Defaults stay out of the URL to keep links short.
    if (key === "page" && Number(value) === 1) continue;
    if (key === "size" && Number(value) === DEFAULT_PAGE_SIZE) continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return `${basePath}${text ? `?${text}` : ""}`;
}

/**
 * A column header that sorts the list. The first click uses `first` (newest
 * or largest first for dates and amounts, A-Z for text), the next reverses.
 */
export function SortableHead({
  label,
  column,
  basePath,
  query,
  first = "asc",
  className,
}: {
  label: string;
  column: string;
  basePath: string;
  query: ListQuery & { sort: string; dir: SortDir };
  first?: SortDir;
  className?: string;
}) {
  const active = query.sort === column;
  const next: SortDir = active ? (query.dir === "asc" ? "desc" : "asc") : first;
  const Icon = !active
    ? ArrowUpDown
    : query.dir === "asc"
      ? ArrowUp
      : ArrowDown;
  const right = className?.includes("text-right");
  return (
    <TableHead
      className={cn("px-4", className)}
      aria-sort={
        active ? (query.dir === "asc" ? "ascending" : "descending") : undefined
      }
    >
      <Link
        href={listHref(basePath, query, { sort: column, dir: next, page: 1 })}
        className={cn(
          "-mx-1 inline-flex items-center gap-1 rounded px-1 py-0.5 hover:bg-muted hover:text-foreground",
          active && "text-foreground",
          right && "flex-row-reverse",
        )}
        title={`Sort by ${label.toLowerCase()}`}
      >
        {label}
        <Icon
          className={cn("size-3.5", active ? "opacity-100" : "opacity-40")}
        />
      </Link>
    </TableHead>
  );
}

/**
 * A plain GET form above the table. Changing filters starts again at page
 * one but keeps the sort and page size.
 */
export function FilterBar({
  basePath,
  query,
  keep = [],
  children,
  className,
}: {
  basePath: string;
  query: ListQuery;
  /** Filters set by a link (not shown in the bar) that should stay on. */
  keep?: string[];
  children: ReactNode;
  className?: string;
}) {
  return (
    <form
      action={basePath}
      className={cn(
        "grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-4",
        className,
      )}
    >
      {["sort", "dir", "size", ...keep].map((key) =>
        query[key] ? (
          <input key={key} type="hidden" name={key} value={query[key]!} />
        ) : null,
      )}
      {children}
      <div className="col-span-full flex items-end gap-2 lg:justify-end">
        <Button variant="outline" asChild>
          <Link href={basePath}>Clear</Link>
        </Button>
        <Button type="submit">Apply filters</Button>
      </div>
    </form>
  );
}

/** One labelled filter in the bar. */
export function FilterField({
  label,
  htmlFor,
  className,
  children,
}: {
  label: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  );
}

/** The search box most lists start with. */
export function SearchField({
  value,
  placeholder,
  className = "lg:col-span-2",
}: {
  value?: string;
  placeholder: string;
  className?: string;
}) {
  return (
    <FilterField label="Search" htmlFor="q" className={className}>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="q"
          name="q"
          type="search"
          defaultValue={value}
          placeholder={placeholder}
          className="pl-8"
        />
      </div>
    </FilterField>
  );
}

/** "1-50 of 230 donations", with room for a total on the right. */
export function ResultBar({
  total,
  page,
  size,
  noun,
  children,
}: {
  total: number;
  page: number;
  size: number;
  /** Plural, e.g. "donations". */
  noun: string;
  children?: ReactNode;
}) {
  const first = (page - 1) * size + 1;
  const last = Math.min(total, page * size);
  const n = (value: number) => value.toLocaleString("en-US");
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-sm text-muted-foreground">
      <p>
        {total
          ? `${n(first)}-${n(last)} of ${n(total)} ${noun}`
          : `No ${noun} found`}
      </p>
      {children}
    </div>
  );
}

/** Shown in place of the table when nothing matches. */
export function EmptyState({
  filtered,
  basePath,
  noun,
}: {
  /** True when filters are on, to offer clearing them. */
  filtered: boolean;
  basePath: string;
  noun: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-12 text-center text-sm text-muted-foreground">
      <p>{filtered ? `No ${noun} match these filters.` : `No ${noun} yet.`}</p>
      {filtered && (
        <Button variant="outline" size="sm" asChild>
          <Link href={basePath}>Clear filters</Link>
        </Button>
      )}
    </div>
  );
}

/** First, previous, next and last page, plus rows per page. */
export function TablePager({
  basePath,
  query,
  page,
  pageCount,
  size,
}: {
  basePath: string;
  query: ListQuery;
  page: number;
  pageCount: number;
  size: number;
}) {
  const step = (
    target: number,
    enabled: boolean,
    label: string,
    icon: ReactNode,
  ) => (
    <Button
      variant="outline"
      size="icon-sm"
      asChild
      aria-label={label}
      title={label}
    >
      {enabled ? (
        <Link href={listHref(basePath, query, { page: target })}>{icon}</Link>
      ) : (
        <span aria-disabled className="pointer-events-none opacity-40">
          {icon}
        </span>
      )}
    </Button>
  );
  return (
    <nav
      aria-label="Pages"
      className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground"
    >
      <div className="flex items-center gap-1.5">
        <span>Rows per page</span>
        {PAGE_SIZES.map((option) =>
          option === size ? (
            <span
              key={option}
              aria-current="true"
              className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground"
            >
              {option}
            </span>
          ) : (
            <Link
              key={option}
              href={listHref(basePath, query, { size: option, page: 1 })}
              className="rounded-md px-2 py-0.5 hover:bg-muted hover:text-foreground"
            >
              {option}
            </Link>
          ),
        )}
      </div>
      <div className="flex items-center gap-1.5">
        <span className="me-1.5 tabular-nums">
          Page {page} of {pageCount}
        </span>
        {step(1, page > 1, "First page", <ChevronsLeft />)}
        {step(page - 1, page > 1, "Previous page", <ChevronLeft />)}
        {step(page + 1, page < pageCount, "Next page", <ChevronRight />)}
        {step(pageCount, page < pageCount, "Last page", <ChevronsRight />)}
      </div>
    </nav>
  );
}
