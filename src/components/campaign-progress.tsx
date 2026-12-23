import { getTranslations } from "next-intl/server";
import { formatUsd } from "@/lib/money";
import type { CampaignView } from "@/modules/campaigns";

/** A rounded bar, the amount raised against the goal, and the gift count. */
export async function CampaignProgress({
  campaign: { goalCents, raisedCents, gifts },
  locale,
}: {
  campaign: CampaignView;
  locale: string;
}) {
  const t = await getTranslations("Campaigns");
  const money = (cents: number) => formatUsd(cents, locale, { whole: true });
  const percent = goalCents
    ? Math.min(100, Math.floor((raisedCents / goalCents) * 100))
    : null;

  return (
    <div className="flex flex-col gap-2 text-sm">
      {percent !== null && (
        <div
          role="progressbar"
          aria-label={t("progress")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-black/[0.07]"
        >
          {/* At least a sliver, so a new campaign still shows a start. */}
          <div
            className="bar-grow bg-leaf h-full rounded-full"
            style={{ width: `${Math.max(percent, 2)}%` }}
          />
        </div>
      )}
      <p className="flex items-baseline justify-between gap-3">
        <span>
          <span className="font-semibold">{money(raisedCents)}</span>
          {goalCents ? (
            <span className="text-black/50">
              {" "}
              {t("ofGoal", { amount: money(goalCents) })}
            </span>
          ) : null}
        </span>
        {percent !== null && (
          <span className="text-emerald-deep font-medium">{percent}%</span>
        )}
      </p>
      <p className="text-xs text-black/50">{t("gifts", { count: gifts })}</p>
    </div>
  );
}
