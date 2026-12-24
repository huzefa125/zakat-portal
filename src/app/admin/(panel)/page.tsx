import {
  Activity,
  ArrowDownRight,
  Banknote,
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  Clock,
  HandCoins,
  Mail,
  Receipt,
  Repeat,
  Undo2,
  UserPlus,
  Users,
  type LucideIcon,
  Building2,
  Landmark,
  Layers,
  Megaphone as MegaphoneIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  CampaignBarChart,
  GiftSizeChart,
  RaisedTrendChart,
  ShareDonut,
} from "@/components/admin/charts";
import { usd, when } from "@/components/admin/format";
import { SectionCard } from "@/components/admin/section-card";
import { StatusBadge } from "@/components/admin/status-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";
import {
  can,
  categoryTotals,
  currentAdmin,
  dashboardStats,
  donationStatuses,
  fundTotals,
  type AdminUser,
} from "@/modules/admin";
import { orgAttention } from "@/modules/orgs";
import { payoutsWaiting } from "@/modules/payouts";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

const count = (n: number) => n.toLocaleString("en-US");
const percent = (n: number) => `${Math.round(n * 100)}%`;

type Kpi = {
  label: string;
  value: string;
  note: string;
  icon: LucideIcon;
  /** A change to show as up or down, as a fraction. */
  change?: number | null;
};

type Attention = {
  label: string;
  value: number | string;
  icon: LucideIcon;
  href: string;
};

/** Review work this admin is allowed to see. */
function reviewItems(
  admin: AdminUser | null,
  orgs: Awaited<ReturnType<typeof orgAttention>>,
): Attention[] {
  const items: Attention[] = [];
  if (can(admin, "organizations.view"))
    items.push(
      {
        label: "Applications to review",
        value: orgs.applications,
        icon: Building2,
        href: "/admin/organizations?status=SUBMITTED",
      },
      {
        label: "Approved organizations",
        value: orgs.approved,
        icon: Landmark,
        href: "/admin/organizations?status=APPROVED",
      },
    );
  if (can(admin, "campaigns.view"))
    items.push({
      label: "Campaigns to review",
      value: orgs.campaigns,
      icon: MegaphoneIcon,
      href: "/admin/campaigns",
    });
  return items;
}

async function Dashboard() {
  const [admin, orgs] = await Promise.all([currentAdmin(), orgAttention()]);
  const waitingPayouts = await payoutsWaiting(admin);
  const payoutItems: Attention[] = waitingPayouts
    ? [
        {
          label: "Payouts waiting for you",
          value: waitingPayouts,
          icon: Banknote,
          href: "/admin/payouts",
        },
      ]
    : [];
  if (!can(admin, "donations.view"))
    return (
      <LimitedDashboard
        admin={admin}
        items={[...reviewItems(admin, orgs), ...payoutItems]}
      />
    );
  const [stats, categories, funds] = await Promise.all([
    dashboardStats(),
    categoryTotals(),
    fundTotals(),
  ]);

  const kpis: Kpi[] = [
    {
      label: "Raised in total",
      value: usd(stats.raisedCents),
      note: `${count(stats.paidCount)} paid gifts, after refunds`,
      icon: HandCoins,
    },
    {
      label: "Last 30 days",
      value: usd(stats.raised30Cents),
      note: `${count(stats.paid30Count)} paid gifts`,
      icon: CalendarDays,
      change: stats.change30,
    },
    {
      label: "Average gift",
      value: usd(stats.averageCents),
      note: "per paid gift, after refunds",
      icon: Receipt,
    },
    {
      label: "Payment success",
      value: stats.successRate === null ? "-" : percent(stats.successRate),
      note: `${count(stats.counts.FAILED ?? 0)} failed payments`,
      icon: CircleCheck,
    },
    {
      label: "Donors",
      value: count(stats.donorCount),
      note: "with at least one paid gift",
      icon: Users,
    },
    {
      label: "New donors",
      value: count(stats.newDonors30),
      note: "first gift in the last 30 days",
      icon: UserPlus,
    },
    {
      label: "Repeat donors",
      value: count(stats.repeatDonors),
      note: stats.donorCount
        ? `${percent(stats.repeatDonors / stats.donorCount)} gave more than once`
        : "gave more than once",
      icon: Repeat,
    },
    {
      label: "Fees covered",
      value: usd(stats.feesCoveredCents),
      note: "paid on top by donors",
      icon: Activity,
    },
  ];

  const attention: Attention[] = [
    {
      label: "Receipts waiting",
      value: stats.waitingReceipts,
      icon: Mail,
      href: "/admin/donations?status=PAID",
    },
    {
      label: "Pending or processing",
      value: (stats.counts.PENDING ?? 0) + (stats.counts.PROCESSING ?? 0),
      icon: Clock,
      href: "/admin/donations?status=PROCESSING",
    },
    {
      label: "Disputed",
      value: stats.counts.DISPUTED ?? 0,
      icon: Activity,
      href: "/admin/donations?status=DISPUTED",
    },
    {
      label: "Refunded in total",
      value: usd(stats.refundedCents),
      icon: Undo2,
      href: "/admin/donations?status=REFUNDED",
    },
    ...reviewItems(admin, orgs),
    ...payoutItems,
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} />
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
        <RaisedTrendChart data={stats.trend} />
        <SectionCard icon={Clock} title="Needs attention" bodyClassName="p-0">
          <ul>
            {attention.map(({ label, value, icon: Icon, href }) => (
              <li key={label} className="border-b last:border-0">
                <Link
                  href={href}
                  className="flex items-center gap-3 px-4 py-3.5 text-sm transition-colors hover:bg-row-hover"
                >
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1">{label}</span>
                  <span className="font-semibold tabular-nums">
                    {typeof value === "number" ? count(value) : value}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <CampaignBarChart data={stats.topCampaigns} />
        <GiftSizeChart data={stats.giftSizes} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <FundCard rows={funds} />
        <CategoryCard rows={categories} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ShareDonut title="Guest or account" data={stats.byDonorType} />
        <ShareDonut title="Checkout language" data={stats.byLanguage} />
        <SectionCard
          icon={Activity}
          title="Donations by status"
          bodyClassName="p-0"
        >
          <ul>
            {donationStatuses.map((status) => (
              <li key={status} className="border-b last:border-0">
                <Link
                  href={`/admin/donations?status=${status}`}
                  className="flex items-center justify-between px-4 py-2 text-sm transition-colors hover:bg-row-hover"
                >
                  <StatusBadge status={status} />
                  <span className="font-medium tabular-nums">
                    {count(stats.counts[status] ?? 0)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      <SectionCard
        icon={HandCoins}
        title="Latest donations"
        bodyClassName="p-0"
        action={
          <Button variant="outline" size="sm" asChild>
            <Link href="/admin/donations">View all</Link>
          </Button>
        }
      >
        {stats.recent.length ? (
          <ul>
            {stats.recent.map((d) => (
              <li
                key={d.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b px-4 py-3 text-sm last:border-0"
              >
                <span className="w-40 truncate font-medium">{d.donorName}</span>
                <span className="flex-1 truncate text-muted-foreground">
                  {d.campaignTitle}
                </span>
                <span className="text-xs text-muted-foreground">
                  {when(d.createdAt)}
                </span>
                <StatusBadge status={d.status} />
                <span className="w-24 text-right font-medium tabular-nums">
                  {usd(d.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">No donations yet.</p>
        )}
      </SectionCard>
    </div>
  );
}

/** Paid giving per fund, so Zakat and Sadaqah are never added together. */
function FundCard({ rows }: { rows: Awaited<ReturnType<typeof fundTotals>> }) {
  return (
    <SectionCard icon={Landmark} title="By fund" bodyClassName="p-0">
      <ul className="grid grid-cols-2">
        {rows.map((row) => (
          <li
            key={row.key}
            className="border-b px-4 py-3 odd:border-r [&:nth-last-child(-n+2)]:border-b-0"
          >
            <p className="text-sm text-muted-foreground">{row.label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {usd(row.cents)}
            </p>
            <p className="text-xs text-muted-foreground tabular-nums">
              {count(row.gifts)} paid gifts
            </p>
            {row.paidOutCents > 0 && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {usd(row.paidOutCents)} paid out
              </p>
            )}
          </li>
        ))}
      </ul>
      {rows.some((row) => row.key === "UNMARKED") && (
        <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
          &ldquo;Not marked&rdquo; is gifts made before donors chose Zakat or
          Sadaqah.
        </p>
      )}
    </SectionCard>
  );
}

/** Paid giving per zakat category, with a bar for each one's share. */
function CategoryCard({
  rows,
}: {
  rows: Awaited<ReturnType<typeof categoryTotals>>;
}) {
  const top = Math.max(1, ...rows.map((r) => r.cents));
  return (
    <SectionCard icon={Layers} title="By zakat category" bodyClassName="p-0">
      <ul>
        {rows.map((row) => (
          <li key={row.key} className="border-b px-4 py-2.5 last:border-0">
            <div className="flex items-center gap-3 text-sm">
              <span className="flex-1 truncate">{row.label}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {count(row.gifts)} gifts
              </span>
              <span className="w-24 text-right font-medium tabular-nums">
                {usd(row.cents)}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 bg-muted">
              <div
                className="h-full bg-foreground"
                style={{ width: `${(row.cents / top) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/** For roles that cannot see money: just the review work they can act on. */
function LimitedDashboard({
  admin,
  items,
}: {
  admin: AdminUser | null;
  items: Attention[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <h1 className="text-xl font-semibold">Welcome, {admin?.name}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your role is {admin?.roleName}. Use the menu for the areas you can
          open.
        </p>
      </section>
      {items.length > 0 && (
        <SectionCard icon={Clock} title="Needs attention" bodyClassName="p-0">
          <ul>
            {items.map(({ label, value, icon: Icon, href }) => (
              <li key={label} className="border-b last:border-0">
                <Link
                  href={href}
                  className="flex items-center gap-3 px-4 py-3.5 text-sm transition-colors hover:bg-row-hover"
                >
                  <Icon className="size-4 text-muted-foreground" />
                  <span className="flex-1">{label}</span>
                  <span className="font-semibold tabular-nums">
                    {typeof value === "number" ? count(value) : value}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}

function KpiCard({ label, value, note, icon: Icon, change }: Kpi) {
  const up = (change ?? 0) >= 0;
  const Arrow = up ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="rounded-xl border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{label}</p>
        <Icon className="size-4 text-muted-foreground" />
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <p className="text-2xl font-semibold tracking-tight tabular-nums">
          {value}
        </p>
        {change != null && (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-xs font-medium tabular-nums",
              up ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <Arrow className="size-3" />
            {percent(Math.abs(change))}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-96 rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
