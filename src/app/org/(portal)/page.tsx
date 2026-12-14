import { CheckCircle2, Circle, HandCoins, Megaphone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { usd } from "@/components/admin/format";
import {
  OrgStatusBadge,
  ReviewBadge,
} from "@/components/admin/org-status-badge";
import { SectionCard } from "@/components/admin/section-card";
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
import { orgOverview, requireOrgUser } from "@/modules/orgs";

export const metadata: Metadata = { title: "Overview" };

export default function OrgHome({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireOrgUser();
  if (!user.organizationId) redirect("/org/apply");
  const [{ org, campaigns, raisedCents, gifts }, query] = await Promise.all([
    orgOverview(),
    searchParams,
  ]);
  const owner = user.role === "OWNER";
  const sent = org.status !== "DRAFT";
  const approved = org.status === "APPROVED";

  const steps = [
    {
      done: sent && org.status !== "NEEDS_INFO",
      title: "Application sent",
      text:
        org.status === "NEEDS_INFO"
          ? `Our team needs more information: ${org.reviewNote ?? ""}`
          : sent
            ? "Your details and documents are with us."
            : "Fill in your details, owners and trustees, and documents.",
      action:
        !sent || org.status === "NEEDS_INFO" ? (
          <Button size="sm" className="w-fit" asChild>
            <Link href="/org/apply">
              {sent ? "Update application" : "Continue application"}
            </Link>
          </Button>
        ) : null,
    },
    {
      done: approved,
      title: "Approved by our team",
      text: approved
        ? "Your organization is approved."
        : org.status === "REJECTED"
          ? `Not approved: ${org.reviewNote ?? ""}`
          : org.status === "SUSPENDED"
            ? `Suspended: ${org.reviewNote ?? ""}`
            : sent
              ? "Our team is reviewing your application."
              : "We review your application once you send it.",
      action: null,
    },
    {
      done: campaigns.some((c) => c.isActive),
      title: "Campaign live",
      text: campaigns.some((c) => c.isActive)
        ? "Donors can give to your campaign."
        : "Request a campaign once you are approved; our team reviews it.",
      action:
        approved && owner ? (
          <Button size="sm" variant="outline" className="w-fit" asChild>
            <Link href="/org/campaigns/new">Request a campaign</Link>
          </Button>
        ) : null,
    },
  ];

  const stats = [
    { label: "Raised", value: usd(raisedCents) },
    { label: "Gifts", value: gifts.toLocaleString("en-US") },
    {
      label: "Live campaigns",
      value: String(campaigns.filter((c) => c.isActive).length),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {query.submitted === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">
          Application sent. We will email you when our team has reviewed it.
        </p>
      )}
      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold">{org.name}</h1>
          <OrgStatusBadge status={org.status} />
        </div>
        <ol className="mt-4 flex flex-col gap-3 border-t pt-4">
          {steps.map((s) => (
            <li key={s.title} className="flex gap-3">
              {s.done ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              ) : (
                <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              )}
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-medium">{s.title}</p>
                <p className="text-sm text-muted-foreground">{s.text}</p>
                {!s.done && s.action}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <SectionCard icon={HandCoins} title="Money">
        <dl className="grid gap-4 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-xs text-muted-foreground">{s.label}</dt>
              <dd className="mt-0.5 text-sm font-medium tabular-nums">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
      </SectionCard>

      <SectionCard
        icon={Megaphone}
        title="Campaigns"
        bodyClassName="p-0"
        action={
          approved && owner ? (
            <Button size="sm" variant="outline" asChild>
              <Link href="/org/campaigns/new">Request new campaign</Link>
            </Button>
          ) : null
        }
      >
        {campaigns.length ? (
          <Table className="min-w-[40rem]">
            <TableHeader className="bg-surface-sunken">
              <TableRow>
                <TableHead className="px-4">Campaign</TableHead>
                <TableHead className="px-4 text-right">Gifts</TableHead>
                <TableHead className="px-4 text-right">Raised</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {campaigns.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="px-4">
                    <Link
                      href={`/org/campaigns/${c.id}`}
                      className="font-medium hover:underline"
                    >
                      {c.title}
                    </Link>{" "}
                    {c.isActive ? (
                      <span className="text-xs text-muted-foreground">
                        Live
                      </span>
                    ) : (
                      <ReviewBadge review={c.review} />
                    )}
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {c.gifts}
                  </TableCell>
                  <TableCell className="px-4 text-right tabular-nums">
                    {usd(c.raisedCents)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <p className="p-4 text-sm text-muted-foreground">No campaigns yet.</p>
        )}
      </SectionCard>
    </div>
  );
}
