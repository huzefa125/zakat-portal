import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

/** Newer/older links that keep the current filters in the URL. */
export function Pager({
  basePath,
  params,
  page,
  pageCount,
}: {
  basePath: string;
  params: Record<string, string | number | undefined>;
  page: number;
  pageCount: number;
}) {
  if (pageCount <= 1) return null;
  const hrefFor = (target: number) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (key !== "page" && value) query.set(key, String(value));
    }
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return `${basePath}${text ? `?${text}` : ""}`;
  };
  const step = (target: number, enabled: boolean, label: React.ReactNode) => (
    <Button variant="outline" size="sm" asChild>
      {enabled ? (
        <Link href={hrefFor(target)}>{label}</Link>
      ) : (
        <span aria-disabled className="pointer-events-none opacity-50">
          {label}
        </span>
      )}
    </Button>
  );
  return (
    <nav className="flex items-center justify-between border-t p-4 text-sm text-muted-foreground">
      <span>
        Page {page} of {pageCount}
      </span>
      <div className="flex gap-2">
        {step(
          page - 1,
          page > 1,
          <>
            <ChevronLeft /> Newer
          </>,
        )}
        {step(
          page + 1,
          page < pageCount,
          <>
            Older <ChevronRight />
          </>,
        )}
      </div>
    </nav>
  );
}
