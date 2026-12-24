import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Circle,
  Gavel,
  Landmark,
  Upload,
  XCircle,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { usd, when } from "@/components/admin/format";
import { PayoutStatusBadge } from "@/components/admin/payout-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { bankCodeLabel } from "@/modules/orgs/rules";
import {
  PAYOUT_FUND_LABELS,
  payoutDetail,
  type PayoutDetail,
} from "@/modules/payouts";
import { decidePayoutAction, recordTransferAction } from "../actions";

export const metadata: Metadata = { title: "Payout" };

export default function PayoutPage({
  params,
  searchParams,
}: PageProps<"/admin/payouts/[id]">) {
  return (
    <div className="flex flex-col gap-4">
      <Button variant="ghost" size="sm" className="w-fit" asChild>
        <Link href="/admin/payouts">
          <ArrowLeft /> All payouts
        </Link>
      </Button>
      <Suspense fallback={<Skeleton className="h-[32rem] rounded-xl" />}>
        <Detail params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-sm">{value || "-"}</dd>
    </div>
  );
}

async function Detail({
  params,
  searchParams,
}: Pick<PageProps<"/admin/payouts/[id]">, "params" | "searchParams">) {
  const { id } = await params;
  const [payout, query] = await Promise.all([payoutDetail(id), searchParams]);
  if (!payout) notFound();
  const org = payout.organization;
  const error = typeof query.error === "string" ? query.error : null;

  return (
    <>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <section className="rounded-xl border bg-card p-4 shadow-xs md:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tabular-nums">
            {usd(payout.amountCents)}
          </h1>
          <span className="text-muted-foreground">
            from {PAYOUT_FUND_LABELS[payout.fund]} to{" "}
            <Link href={`/admin/organizations/${org.id}`} className="underline">
              {org.name}
            </Link>
          </span>
          <PayoutStatusBadge status={payout.status} />
        </div>
        <p className="mt-3 whitespace-pre-line text-sm">{payout.purpose}</p>
        {payout.rejectReason && (
          <p className="mt-2 text-sm text-destructive">
            Reason: {payout.rejectReason}
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-4">
          <SectionCard icon={Gavel} title="Steps">
            <Timeline payout={payout} />
          </SectionCard>
          <Actions payout={payout} />
        </div>

        <div className="flex flex-col gap-4">
          <SectionCard icon={Landmark} title="Bank account">
            <dl className="grid gap-3">
              <Fact label="Account name" value={org.bankAccountName} />
              <Fact label="Bank" value={org.bankName} />
              <Fact
                label="Account number"
                value={
                  payout.bankAccountNumber ? (
                    <span className="font-mono">
                      {payout.bankAccountNumber}
                    </span>
                  ) : (
                    `Ending ${org.bankAccountLast4}`
                  )
                }
              />
              <Fact label={bankCodeLabel(org.country)} value={org.bankCode} />
              <Fact label="SWIFT" value={org.bankSwift} />
              <Fact
                label="At the time of the request"
                value={payout.bankSnapshot}
              />
            </dl>
          </SectionCard>

          <SectionCard
            icon={Banknote}
            title={`${PAYOUT_FUND_LABELS[payout.fund]} balance`}
          >
            <dl className="grid grid-cols-2 gap-3">
              <Fact label="Raised" value={usd(payout.balance.raisedCents)} />
              <Fact label="Paid out" value={usd(payout.balance.paidCents)} />
              <Fact
                label="Requested, not paid"
                value={usd(payout.balance.pendingCents)}
              />
              <Fact
                label="Available"
                value={
                  <span
                    className={
                      payout.balance.availableCents < 0
                        ? "font-medium text-destructive"
                        : "font-medium"
                    }
                  >
                    {usd(payout.balance.availableCents)}
                  </span>
                }
              />
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              Raised is paid gifts to this organization&rsquo;s campaigns, after
              card and platform fees and refunds. This payout is already counted
              in the requested or paid amount.
            </p>
          </SectionCard>
        </div>
      </div>
    </>
  );
}

function Timeline({ payout }: { payout: PayoutDetail }) {
  const steps: {
    title: string;
    by: string | null;
    at: Date | null;
    failed?: boolean;
  }[] = [
    { title: "Requested", by: payout.requestedByName, at: payout.requestedAt },
    {
      title: "First approval",
      by: payout.firstApprovedByName,
      at: payout.firstApprovedAt,
    },
    {
      title: "Final approval",
      by: payout.finalApprovedByName,
      at: payout.finalApprovedAt,
    },
    { title: "Transfer recorded", by: payout.paidByName, at: payout.paidAt },
  ];
  if (payout.status === "REJECTED" || payout.status === "CANCELED") {
    steps.push({
      title: payout.status === "REJECTED" ? "Rejected" : "Canceled",
      by: payout.closedByName,
      at: payout.closedAt,
      failed: true,
    });
  }
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((s) => (
        <li key={s.title} className="flex gap-3">
          {s.failed ? (
            <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
          ) : s.at ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          ) : (
            <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          )}
          <div className="text-sm">
            <p className="font-medium">{s.title}</p>
            {s.at && (
              <p className="text-muted-foreground">
                {s.by} · {when(s.at)}
              </p>
            )}
          </div>
        </li>
      ))}
      {payout.status === "PAID" && (
        <li className="ml-7 grid gap-1 rounded-lg bg-surface-sunken p-3 text-sm">
          <p>
            Reference:{" "}
            <span className="font-mono">{payout.transferReference}</span>
          </p>
          {payout.sentMinor !== null && payout.sentCurrency && (
            <p>
              Sent: {(payout.sentMinor / 100).toLocaleString("en-US")}{" "}
              {payout.sentCurrency}
            </p>
          )}
          {payout.proofUrl ? (
            <a
              href={payout.proofUrl}
              target="_blank"
              rel="noreferrer"
              className="w-fit underline"
            >
              Open the bank receipt
            </a>
          ) : (
            <span className="text-muted-foreground">
              Receipt link unavailable
            </span>
          )}
        </li>
      )}
    </ol>
  );
}

function Actions({ payout }: { payout: PayoutDetail }) {
  const { allowed } = payout;
  if (payout.ownFirstApproval) {
    return (
      <p className="rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">
        You gave the first approval, so someone else has to give the final one.
      </p>
    );
  }
  if (!allowed.first && !allowed.final && !allowed.reject && !allowed.transfer)
    return null;

  return (
    <>
      {allowed.transfer && (
        <SectionCard icon={Upload} title="Record the bank transfer">
          <form
            action={recordTransferAction}
            className="grid gap-3 sm:grid-cols-2"
          >
            <input type="hidden" name="id" value={payout.id} />
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              Transfer reference
              <Input name="reference" required maxLength={120} />
            </label>
            <label className="grid gap-1.5 text-sm">
              Amount sent, if not US dollars (optional)
              <Input
                name="sentAmount"
                inputMode="decimal"
                placeholder="83000"
              />
            </label>
            <label className="grid gap-1.5 text-sm">
              Currency
              <Input
                name="sentCurrency"
                maxLength={3}
                placeholder="INR"
                className="uppercase"
              />
            </label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              Bank receipt (PDF, JPG or PNG, up to 5 MB)
              <Input
                name="proof"
                type="file"
                required
                accept="application/pdf,image/jpeg,image/png"
              />
            </label>
            <Button type="submit" size="sm" className="w-fit">
              Mark as paid
            </Button>
          </form>
        </SectionCard>
      )}

      {(allowed.first || allowed.final || allowed.reject) && (
        <SectionCard icon={Gavel} title="Decision">
          <form action={decidePayoutAction} className="flex flex-col gap-3">
            <input type="hidden" name="id" value={payout.id} />
            {allowed.reject && (
              <label className="grid gap-1.5 text-sm">
                Reason, if you reject (sent to the organization)
                <Textarea name="reason" maxLength={1000} rows={3} />
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              {allowed.first && (
                <Button name="decision" value="first" size="sm">
                  Give first approval
                </Button>
              )}
              {allowed.final && (
                <Button name="decision" value="final" size="sm">
                  Give final approval
                </Button>
              )}
              {allowed.reject && (
                <Button
                  name="decision"
                  value="reject"
                  size="sm"
                  variant="destructive"
                >
                  Reject
                </Button>
              )}
            </div>
          </form>
        </SectionCard>
      )}
    </>
  );
}
