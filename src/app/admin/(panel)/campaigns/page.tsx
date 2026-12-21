import { ExternalLink, Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PublishSwitch } from "@/components/admin/campaign-actions";
import {
  EmptyState,
  FilterBar,
  FilterField,
  listHref,
  ResultBar,
  SearchField,
  SortableHead,
  TablePager,
} from "@/components/admin/data-table";
import { usd, when } from "@/components/admin/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { campaignImage } from "@/lib/campaign-image";
import {
  can,
  currentAdmin,
  listAdminCampaigns,
  parseCampaignFilters,
} from "@/modules/admin";
import { CATEGORY_LABELS, ZAKAT_CATEGORIES } from "@/modules/campaigns";
import { organizationChoices } from "@/modules/orgs";

export const metadata: Metadata = { title: "Campaigns" };

const BASE = "/admin/campaigns";

const TABS = [
  { value: "", label: "All" },
  { value: "live", label: "Live" },
  { value: "review", label: "To review" },
  { value: "changes", label: "Sent back" },
  { value: "hidden", label: "Not live" },
] as const;

export default function CampaignsPage({
  searchParams,
}: PageProps<"/admin/campaigns">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Campaigns searchParams={searchParams} />
    </Suspense>
  );
}

async function Campaigns({
  searchParams,
}: Pick<PageProps<"/admin/campaigns">, "searchParams">) {
  const filters = parseCampaignFilters(await searchParams);
  const [result, admin, orgs] = await Promise.all([
    listAdminCampaigns(filters),
    currentAdmin(),
    organizationChoices(),
  ]);
  const manage = can(admin, "campaigns.manage");
  const head = { basePath: BASE, query: filters };
  const filtered = Boolean(
    filters.q || filters.state || filters.category || filters.org,
  );

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      {/* Status tabs keep the search, filters and sort. */}
      <div className="flex flex-wrap items-center gap-1.5 border-b px-4 py-2.5">
        {TABS.map((t) => (
          <Button
            key={t.value || "all"}
            size="sm"
            variant={(filters.state ?? "") === t.value ? "default" : "outline"}
            asChild
          >
            <Link href={listHref(BASE, filters, { state: t.value, page: 1 })}>
              {t.label}
              <span className="tabular-nums opacity-70">
                {t.value ? result.counts[t.value] : result.all}
              </span>
            </Link>
          </Button>
        ))}
        {manage && (
          <Button size="sm" className="ms-auto" asChild>
            <Link href="/admin/campaigns/new">
              <Plus /> New campaign
            </Link>
          </Button>
        )}
      </div>
      <FilterBar
        basePath={BASE}
        query={filters}
        keep={["state"]}
        className="lg:grid-cols-3"
      >
        <SearchField
          value={filters.q}
          placeholder="Title, link or organization"
        />
        <FilterField label="Category">
          <Select name="category" defaultValue={filters.category ?? "all"}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {ZAKAT_CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
        <FilterField label="Paid to">
          <Select name="org" defaultValue={filters.org ?? "all"}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Everyone</SelectItem>
              <SelectItem value="platform">The platform</SelectItem>
              {orgs.map((o) => (
                <SelectItem key={o.id} value={o.id}>
                  {o.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
      </FilterBar>
      <ResultBar
        total={result.total}
        page={filters.page}
        size={filters.size}
        noun="campaigns"
      />
      {result.rows.length ? (
        <Table className="min-w-[56rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <SortableHead {...head} label="Campaign" column="title" />
              <TableHead className="px-4">Status</TableHead>
              <SortableHead
                {...head}
                label="Raised"
                column="raised"
                first="desc"
                className="w-64"
              />
              <SortableHead
                {...head}
                label="Gifts"
                column="gifts"
                first="desc"
                className="text-right"
              />
              <SortableHead
                {...head}
                label="Updated"
                column="updated"
                first="desc"
              />
              <TableHead className="px-4 text-right">Live</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((c) => {
              const pct = c.goalCents
                ? Math.min(100, Math.round((c.raisedCents / c.goalCents) * 100))
                : null;
              return (
                <TableRow key={c.id} className="hover:bg-row-hover">
                  <TableCell className="px-4">
                    <div className="flex items-center gap-3">
                      <span className="relative h-10 w-16 shrink-0 overflow-hidden rounded-md border">
                        <Image
                          src={campaignImage(c.slug, c.imageId)}
                          alt=""
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      </span>
                      <span className="min-w-0">
                        <Link
                          href={`/admin/campaigns/${c.id}`}
                          className="block truncate font-medium hover:underline"
                        >
                          {c.title}
                        </Link>
                        <span className="block truncate text-xs text-muted-foreground">
                          /campaigns/{c.slug}
                          {c.organization && ` · ${c.organization.name}`}
                          {` · ${c.category ? CATEGORY_LABELS[c.category] : "No category"}`}
                        </span>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4">
                    {c.isActive ? (
                      <Badge>Live</Badge>
                    ) : c.review === "PENDING" ? (
                      <Badge variant="secondary">To review</Badge>
                    ) : c.review === "CHANGES" ? (
                      <Badge variant="outline">Sent back</Badge>
                    ) : (
                      <Badge variant="outline">Draft</Badge>
                    )}
                  </TableCell>
                  <TableCell className="px-4">
                    <p className="text-sm tabular-nums">
                      <span className="font-medium">{usd(c.raisedCents)}</span>
                      {c.goalCents ? (
                        <span className="text-muted-foreground">
                          {" "}
                          of {usd(c.goalCents)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground"> no goal</span>
                      )}
                    </p>
                    {pct !== null && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full bg-primary"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {pct}%
                        </span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {c.gifts}
                  </TableCell>
                  <TableCell className="px-4 text-muted-foreground">
                    {when(c.updatedAt)}
                  </TableCell>
                  <TableCell className="px-4">
                    <div className="flex items-center justify-end gap-2">
                      {c.isActive && (
                        <Button variant="ghost" size="icon" asChild>
                          <a
                            href={`/en/campaigns/${c.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            aria-label="Open on the site"
                          >
                            <ExternalLink />
                          </a>
                        </Button>
                      )}
                      {manage ? (
                        <PublishSwitch
                          id={c.id}
                          isActive={c.isActive}
                          seenAt={c.updatedAt}
                        />
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {c.isActive ? "Yes" : "No"}
                        </span>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : filtered || !manage ? (
        <EmptyState filtered={filtered} basePath={BASE} noun="campaigns" />
      ) : (
        <div className="flex flex-col items-center gap-3 p-10 text-center">
          <p className="text-sm text-muted-foreground">No campaigns yet.</p>
          <Button asChild>
            <Link href="/admin/campaigns/new">
              <Plus /> Create the first one
            </Link>
          </Button>
        </div>
      )}
      <TablePager
        basePath={BASE}
        query={filters}
        page={filters.page}
        pageCount={result.pageCount}
        size={filters.size}
      />
    </div>
  );
}
