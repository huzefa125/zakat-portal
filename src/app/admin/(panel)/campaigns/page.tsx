import { ExternalLink, Plus } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { PublishSwitch } from "@/components/admin/campaign-actions";
import { usd, when } from "@/components/admin/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { listAdminCampaigns } from "@/modules/admin";

export const metadata: Metadata = { title: "Campaigns" };

export default function CampaignsPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Campaigns />
    </Suspense>
  );
}

async function Campaigns() {
  const campaigns = await listAdminCampaigns();
  const live = campaigns.filter((c) => c.isActive).length;

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3">
        <p className="text-sm text-muted-foreground">
          {campaigns.length} campaigns, {live} live on the site
        </p>
        <Button size="sm" className="ml-auto" asChild>
          <Link href="/admin/campaigns/new">
            <Plus /> New campaign
          </Link>
        </Button>
      </div>

      {campaigns.length ? (
        <Table className="min-w-[56rem]">
          <TableHeader className="bg-surface-sunken">
            <TableRow>
              <TableHead className="px-4">Campaign</TableHead>
              <TableHead className="px-4">Status</TableHead>
              <TableHead className="w-64 px-4">Raised</TableHead>
              <TableHead className="px-4 text-right">Gifts</TableHead>
              <TableHead className="px-4">Updated</TableHead>
              <TableHead className="px-4 text-right">Live</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {campaigns.map((c) => {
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
                        </span>
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="px-4">
                    {c.isActive ? (
                      <Badge>Live</Badge>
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
                      <PublishSwitch id={c.id} isActive={c.isActive} />
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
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
    </div>
  );
}
