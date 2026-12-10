"use client";

import { BarChart3, PieChart as PieIcon, TrendingUp } from "lucide-react";
import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { SectionCard } from "@/components/admin/section-card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { cn } from "@/lib/utils";

const dollars = (value: number, compact = false) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
    notation: compact ? "compact" : "standard",
  }).format(value);

const shortDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

const RANGES = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
] as const;

const trendConfig = {
  raised: { label: "Raised", color: "var(--chart-1)" },
  gifts: { label: "Gifts", color: "var(--chart-3)" },
} satisfies ChartConfig;

/** Money raised per day, with a 7/30/90 day switch. */
export function RaisedTrendChart({
  data,
}: {
  data: { date: string; raised: number; gifts: number }[];
}) {
  const [days, setDays] = useState<number>(30);
  const shown = data.slice(-days);
  const total = shown.reduce((sum, d) => sum + d.raised, 0);
  const gifts = shown.reduce((sum, d) => sum + d.gifts, 0);

  return (
    <SectionCard
      icon={TrendingUp}
      title="Raised over time"
      action={
        <div className="flex rounded-md border p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.days}
              type="button"
              onClick={() => setDays(r.days)}
              className={cn(
                "rounded-sm px-2.5 py-1 text-xs transition-colors",
                days === r.days
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="mb-4 flex gap-8">
        <div>
          <p className="text-xs text-muted-foreground">Raised</p>
          <p className="text-xl font-semibold tabular-nums">{dollars(total)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Paid gifts</p>
          <p className="text-xl font-semibold tabular-nums">
            {gifts.toLocaleString("en-US")}
          </p>
        </div>
      </div>
      <ChartContainer config={trendConfig} className="aspect-auto h-64 w-full">
        <AreaChart data={shown} margin={{ left: 4, right: 4 }}>
          <defs>
            <linearGradient id="fillRaised" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="5%"
                stopColor="var(--color-raised)"
                stopOpacity={0.25}
              />
              <stop
                offset="95%"
                stopColor="var(--color-raised)"
                stopOpacity={0.02}
              />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={28}
            tickFormatter={shortDate}
          />
          <YAxis
            width={48}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v: number) => dollars(v, true)}
          />
          <ChartTooltip
            cursor={false}
            content={
              <ChartTooltipContent
                labelFormatter={(value) => shortDate(String(value))}
                formatter={(value, name) => (
                  <div className="flex w-full justify-between gap-4">
                    <span className="text-muted-foreground">
                      {trendConfig[name as keyof typeof trendConfig]?.label}
                    </span>
                    <span className="font-medium tabular-nums">
                      {name === "raised" ? dollars(Number(value)) : value}
                    </span>
                  </div>
                )}
              />
            }
          />
          <Area
            dataKey="raised"
            type="monotone"
            fill="url(#fillRaised)"
            stroke="var(--color-raised)"
            strokeWidth={2}
          />
        </AreaChart>
      </ChartContainer>
    </SectionCard>
  );
}

const barConfig = {
  raised: { label: "Raised", color: "var(--chart-1)" },
  gifts: { label: "Gifts", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** Net raised per campaign, largest first. */
export function CampaignBarChart({
  data,
}: {
  data: { title: string; raised: number; gifts: number }[];
}) {
  return (
    <SectionCard icon={BarChart3} title="Raised by campaign">
      {data.length ? (
        <ChartContainer
          config={barConfig}
          className="aspect-auto w-full"
          style={{ height: Math.max(160, data.length * 44) }}
        >
          <BarChart
            data={data}
            layout="vertical"
            margin={{ left: 0, right: 16 }}
          >
            <CartesianGrid horizontal={false} />
            <YAxis
              dataKey="title"
              type="category"
              width={130}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: string) =>
                v.length > 18 ? `${v.slice(0, 17)}…` : v
              }
            />
            <XAxis
              type="number"
              tickLine={false}
              axisLine={false}
              tickFormatter={(v: number) => dollars(v, true)}
            />
            <ChartTooltip
              cursor={{ fill: "var(--row-hover)" }}
              content={
                <ChartTooltipContent
                  formatter={(value, _name, item) => (
                    <div className="flex w-full justify-between gap-4">
                      <span className="text-muted-foreground">
                        {item.payload.gifts} gifts
                      </span>
                      <span className="font-medium tabular-nums">
                        {dollars(Number(value))}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Bar
              dataKey="raised"
              fill="var(--color-raised)"
              radius={4}
              barSize={22}
            />
          </BarChart>
        </ChartContainer>
      ) : (
        <Empty />
      )}
    </SectionCard>
  );
}

/** How many paid gifts fall in each size band. */
export function GiftSizeChart({
  data,
}: {
  data: { label: string; gifts: number }[];
}) {
  const any = data.some((d) => d.gifts > 0);
  return (
    <SectionCard icon={BarChart3} title="Gift sizes">
      {any ? (
        <ChartContainer config={barConfig} className="aspect-auto h-56 w-full">
          <BarChart data={data} margin={{ left: 0, right: 4 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
            />
            <YAxis
              width={32}
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip
              cursor={{ fill: "var(--row-hover)" }}
              content={<ChartTooltipContent hideIndicator />}
            />
            <Bar dataKey="gifts" fill="var(--color-gifts)" radius={4} />
          </BarChart>
        </ChartContainer>
      ) : (
        <Empty />
      )}
    </SectionCard>
  );
}

const SHADES = [
  "var(--chart-1)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-2)",
  "var(--chart-5)",
];

/** A donut of net raised split by one attribute, with a legend table. */
export function ShareDonut({
  title,
  data,
}: {
  title: string;
  data: { label: string; raised: number; gifts: number }[];
}) {
  const total = data.reduce((sum, d) => sum + d.raised, 0);
  const config = Object.fromEntries(
    data.map((d, i) => [
      d.label,
      { label: d.label, color: SHADES[i % SHADES.length] },
    ]),
  ) satisfies ChartConfig;

  return (
    <SectionCard icon={PieIcon} title={title}>
      {total > 0 ? (
        <div className="flex items-center gap-4">
          <ChartContainer
            config={config}
            className="aspect-square h-36 shrink-0"
          >
            <PieChart>
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    hideLabel
                    formatter={(value, name) => (
                      <div className="flex w-full justify-between gap-4">
                        <span className="text-muted-foreground">{name}</span>
                        <span className="font-medium tabular-nums">
                          {dollars(Number(value))}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <Pie
                data={data}
                dataKey="raised"
                nameKey="label"
                innerRadius={42}
                outerRadius={66}
                strokeWidth={2}
                stroke="var(--card)"
              >
                {data.map((d, i) => (
                  <Cell key={d.label} fill={SHADES[i % SHADES.length]} />
                ))}
              </Pie>
            </PieChart>
          </ChartContainer>
          <ul className="flex-1 space-y-2 text-sm">
            {data.map((d, i) => (
              <li key={d.label} className="flex items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-sm"
                  style={{ background: SHADES[i % SHADES.length] }}
                />
                <span className="flex-1 truncate">{d.label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {Math.round((d.raised / total) * 100)}%
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Empty />
      )}
    </SectionCard>
  );
}

function Empty() {
  return (
    <p className="py-10 text-center text-sm text-muted-foreground">
      No paid gifts yet.
    </p>
  );
}
