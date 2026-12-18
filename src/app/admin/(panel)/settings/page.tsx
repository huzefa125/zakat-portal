import { Percent } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { SectionCard } from "@/components/admin/section-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { can, feeSettings, requireAdmin } from "@/modules/admin";
import { feesFrom, grossUp, KAFFARAH_MEALS } from "@/modules/donations";
import { saveFeeSettingsAction } from "./actions";

export const metadata: Metadata = { title: "Fees and fixed gifts" };

export default function SettingsPage({
  searchParams,
}: PageProps<"/admin/settings">) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Settings searchParams={searchParams} />
    </Suspense>
  );
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

async function Settings({
  searchParams,
}: Pick<PageProps<"/admin/settings">, "searchParams">) {
  const [admin, settings, query] = await Promise.all([
    requireAdmin("donations.view"),
    feeSettings(),
    searchParams,
  ]);
  const manage = can(admin, "donations.manage");
  const rates = {
    percentBps: settings.feePercentBps,
    fixedCents: settings.feeFixedCents,
    platformBps: settings.platformFeeBps,
  };
  const example = feesFrom(10_000, rates);
  const fitrFor4 = settings.fitrCents * 4;
  const field = "flex flex-col gap-1.5 text-sm font-medium";
  const hint = "text-xs font-normal text-muted-foreground";
  const input = (name: string, value: number, step = "0.01") => (
    <Input
      name={name}
      type="number"
      inputMode="decimal"
      step={step}
      min="0"
      required
      disabled={!manage}
      defaultValue={(value / 100).toFixed(2)}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      {typeof query.error === "string" && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-card px-4 py-3 text-sm text-destructive"
        >
          {query.error}
        </p>
      )}
      {query.saved === "1" && (
        <p className="rounded-lg border bg-card px-4 py-3 text-sm">
          Saved. Donors see the new amounts within a few minutes.
        </p>
      )}
      <form action={saveFeeSettingsAction} className="flex flex-col gap-4">
        <SectionCard icon={Percent} title="Fees">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Fees are taken out of ordinary gifts. On a $100 gift today: card
              fee {usd(example.stripeFeeCents)}, platform fee{" "}
              {usd(example.platformFeeCents)}, and {usd(example.netCents)}{" "}
              reaches the cause.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <label className={field}>
                Platform fee (%)
                {input("platformFeeBps", settings.platformFeeBps)}
                <span className={hint}>
                  The site&apos;s share of every gift. 0 for none.
                </span>
              </label>
              <label className={field}>
                Card fee (%)
                {input("feePercentBps", settings.feePercentBps)}
                <span className={hint}>
                  Your Stripe rate, used to estimate the card fee. Usually 2.9.
                </span>
              </label>
              <label className={field}>
                Card fee, fixed part ($)
                {input("feeFixedCents", settings.feeFixedCents)}
                <span className={hint}>Per payment. Usually 0.30.</span>
              </label>
            </div>
          </div>
        </SectionCard>

        <SectionCard icon={Percent} title="Zakat al-Fitr, Fidya and Kaffarah">
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              Donors pick how many people, fasts or oaths. Fees are added on top
              of these, so the full amount reaches those in need: Zakat al-Fitr
              for 4 people is {usd(fitrFor4)} for the cause, and the donor pays{" "}
              {usd(grossUp(fitrFor4, rates))}.
            </p>
            <div className="grid gap-4 md:grid-cols-3">
              <label className={field}>
                Zakat al-Fitr, per person ($)
                {input("fitrCents", settings.fitrCents)}
              </label>
              <label className={field}>
                Fidya, per missed fast ($)
                {input("fidyaCents", settings.fidyaCents)}
              </label>
              <label className={field}>
                Kaffarah, one meal ($)
                {input("kaffarahMealCents", settings.kaffarahMealCents)}
                <span className={hint}>
                  A broken fast is {KAFFARAH_MEALS.KAFFARAH_FAST} meals (
                  {usd(
                    settings.kaffarahMealCents * KAFFARAH_MEALS.KAFFARAH_FAST,
                  )}
                  ), a broken oath {KAFFARAH_MEALS.KAFFARAH_OATH} (
                  {usd(
                    settings.kaffarahMealCents * KAFFARAH_MEALS.KAFFARAH_OATH,
                  )}
                  ).
                </span>
              </label>
            </div>
          </div>
        </SectionCard>

        {manage ? (
          <div>
            <Button type="submit">Save</Button>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            You can see these settings. Changing them needs the Donations
            &quot;manage&quot; permission.
          </p>
        )}
      </form>
    </div>
  );
}
