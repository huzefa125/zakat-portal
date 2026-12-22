import { getTranslations } from "next-intl/server";
import { formatUsd } from "@/lib/money";
import type { CampaignView } from "@/modules/campaigns";

/** Raised so far in serif, a thin bar that grows in, and the gift count. */
export async function CampaignProgress({
  campaign: { goalCents, raisedCents, gifts },
  locale,
}: {
  campaign: CampaignView;
  locale: string;
}) {
  const [t, page] = await Promise.all([
    getTranslations("Campaigns"),
    getTranslations("CampaignPage"),
  ]);
  const money = (cents: number) => formatUsd(cents, locale, { whole: true });
  const giftLine = (
    <span className="text-xs text-black/55">
      {t("gifts", { count: gifts })}
    </span>
  );
  if (!goalCents) return <p>{giftLine}</p>;
  const percent = Math.min(100, Math.floor((raisedCents / goalCents) * 100));

  return (
    <div className="flex flex-col gap-2.5 text-start">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="font-display text-forest text-xl">
          {t("raised", { amount: money(raisedCents) })}
        </span>
        <span className="text-xs text-black/50">
          {t("goal", { amount: money(goalCents) })}
        </span>
      </p>
      <div
        role="progressbar"
        aria-label={t("progress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-[3px] overflow-hidden bg-black/10"
      >
        {/* At least a sliver, so a new campaign still shows a start. */}
        <div
          className="bar-grow bg-gold h-full"
          style={{ width: `${Math.max(percent, 1)}%` }}
        />
      </div>
      <p className="flex items-center justify-between gap-3">
        {giftLine}
        <span className="text-xs font-medium text-black/60">
          {page("funded", { percent })}
        </span>
      </p>
    </div>
  );
}
