import { Banknote, HandCoins, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { usd, when } from "@/components/admin/format";
import { PayoutStatusBadge } from "@/components/admin/payout-status-badge";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { myPayouts, PAYOUT_FUND_LABELS } from "@/modules/payouts";
import { cancelPayoutAction, requestPayoutAction } from "./actions";

export const metadata: Metadata = { title: "Payouts" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const DONE: Record<string, string> = {
  requested:
    "Request sent. Two people on our team approve each payout; we will email you at each step.",
  canceled: "Request canceled.",
};

export default function PayoutsPage({
  searchParams,
}: {
  searchParams: Search;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Payouts searchParams={searchParams} />
    </Suspense>
  );
}

async function Payouts({ searchParams }: { searchParams: Search }) {
  const [data, query] = await Promise.all([myPayouts(), searchParams]);
  const { approved, hasBank, bank, balances, payouts, user } = data;
  const owner = user.role === "OWNER";
  const error = typeof query.error === "string" ? query.error : null;
  const done = typeof query.done === "string" ? DONE[query.done] : null;
  const requestable = balances.filter((b) => b.availableCents >= 100);

  return (
    <div className="flex flex-col gap-4">
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {done && (
        <p
          role="status"
          className="rounded-lg border bg-card px-4 py-3 text-sm"
        >
          {done}
        </p>
      )}

      <SectionCard icon={HandCoins} title="Balance by fund" bodyClassName="p-0">
        <ul className="grid sm:grid-cols-2 lg:grid-cols-5">
          {balances.map((b) => (
            <li
              key={b.fund}
              className="border-b px-4 py-3 sm:border-r lg:border-b-0 lg:last:border-r-0"
            >
              <p className="text-sm text-muted-foreground">{b.label}</p>
              <p className="mt-1 text-xl font-semibold tabular-nums">
                {usd(Math.max(0, b.availableCents))}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">
                available of {usd(b.raisedCents)} raised
              </p>
              {b.pendingCents + b.paidCents > 0 && (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {usd(b.paidCents)} paid · {usd(b.pendingCents)} in review
                </p>
              )}
            </li>
          ))}
        </ul>
        <p className="border-t px-4 py-2.5 text-xs text-muted-foreground">
          Raised is what donors gave to your campaigns, after card and platform
          fees and refunds. Each fund is paid out separately: Zakat is never
          mixed with Sadaqah.
        </p>
      </SectionCard>

      <SectionCard icon={Send} title="Request a payout">
        {!approved ? (
          <p className="text-sm text-muted-foreground">
            You can request payouts once your organization is approved.
          </p>
        ) : !hasBank ? (
          <p className="text-sm text-muted-foreground">
            Add your bank account to your{" "}
            <Link href="/org/apply" className="underline">
              application
            </Link>{" "}
            first.
          </p>
        ) : !owner ? (
          <p className="text-sm text-muted-foreground">
            Only owners of the organization can request payouts.
          </p>
        ) : requestable.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing is available to request yet. Money becomes available when
            donors give to your campaigns.
          </p>
        ) : (
          <form
            action={requestPayoutAction}
            className="grid gap-3 sm:grid-cols-2"
          >
            <label className="grid gap-1.5 text-sm">
              Fund
              <Select name="fund" defaultValue={requestable[0].fund} required>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {requestable.map((b) => (
                    <SelectItem key={b.fund} value={b.fund}>
                      {b.label}: {usd(b.availableCents)} available
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="grid gap-1.5 text-sm">
              Amount in US dollars
              <Input
                name="amount"
                inputMode="decimal"
                placeholder="500"
                required
              />
            </label>
            <label className="grid gap-1.5 text-sm sm:col-span-2">
              What the money is for
              <Textarea
                name="purpose"
                rows={3}
                minLength={5}
                maxLength={1000}
                required
                placeholder="For example: food for 120 students in March"
              />
            </label>
            <p className="text-xs text-muted-foreground sm:col-span-2">
              We send it to {bank}. Two people on our team approve each payout
              before the transfer.
            </p>
            <Button type="submit" size="sm" className="w-fit">
              Send request
            </Button>
          </form>
        )}
      </SectionCard>

      <SectionCard icon={Banknote} title="Your payouts" bodyClassName="p-0">
        {payouts.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No payouts yet.</p>
        ) : (
          <ul className="divide-y">
            {payouts.map((p) => (
              <li
                key={p.id}
                className="flex flex-col gap-1.5 px-4 py-3 text-sm"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold tabular-nums">
                    {usd(p.amountCents)}
                  </span>
                  <span className="text-muted-foreground">
                    {PAYOUT_FUND_LABELS[p.fund]}
                  </span>
                  <PayoutStatusBadge status={p.status} />
                  <span className="ml-auto text-xs text-muted-foreground">
                    {when(p.requestedAt)}
                  </span>
                </div>
                <p className="text-muted-foreground">{p.purpose}</p>
                {p.status === "REJECTED" && p.rejectReason && (
                  <p className="text-destructive">Reason: {p.rejectReason}</p>
                )}
                {p.status === "PAID" && (
                  <p className="flex flex-wrap gap-x-3">
                    <span>
                      Reference:{" "}
                      <span className="font-mono">{p.transferReference}</span>
                    </span>
                    {p.sentMinor !== null && p.sentCurrency && (
                      <span>
                        Sent {(p.sentMinor / 100).toLocaleString("en-US")}{" "}
                        {p.sentCurrency}
                      </span>
                    )}
                    {p.proofUrl && (
                      <a
                        href={p.proofUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        Bank receipt
                      </a>
                    )}
                  </p>
                )}
                {p.status === "REQUESTED" && owner && (
                  <form action={cancelPayoutAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <Button type="submit" variant="outline" size="sm">
                      Cancel request
                    </Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
