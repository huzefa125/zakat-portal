/**
 * Sorting and paging for list pages, read from the URL so every view can be
 * bookmarked or shared: ?sort=amount&dir=asc&page=2&size=100.
 */

export const PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_PAGE_SIZE = 50;

export type SortDir = "asc" | "desc";

export type ListParams<S extends string> = {
  sort: S;
  dir: SortDir;
  page: number;
  size: number;
};

type Raw = Record<string, string | string[] | undefined>;

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/** Reads sort, direction, page and page size, falling back on bad input. */
export function parseListParams<S extends string>(
  raw: Raw,
  sorts: readonly S[],
  fallback: { sort: S; dir: SortDir },
): ListParams<S> {
  const sortValue = one(raw.sort);
  const sort = sorts.includes(sortValue as S)
    ? (sortValue as S)
    : fallback.sort;
  const dirValue = one(raw.dir);
  const dir: SortDir =
    dirValue === "asc" || dirValue === "desc"
      ? dirValue
      : sort === fallback.sort
        ? fallback.dir
        : "asc";
  const page = Math.min(
    10_000,
    Math.max(1, Math.floor(Number(one(raw.page)) || 1)),
  );
  const sizeValue = Number(one(raw.size));
  const size = (PAGE_SIZES as readonly number[]).includes(sizeValue)
    ? sizeValue
    : DEFAULT_PAGE_SIZE;
  return { sort, dir, page, size };
}

/** Prisma skip/take for a page. */
export const pageWindow = ({ page, size }: { page: number; size: number }) => ({
  skip: (page - 1) * size,
  take: size,
});

/** Page count for a total, never below one. */
export const pageCountFor = (total: number, size: number) =>
  Math.max(1, Math.ceil(total / size));
