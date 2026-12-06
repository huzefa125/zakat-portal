import { getTranslations } from "next-intl/server";
import { formatUsd } from "@/lib/money";
import type { CampaignView } from "@/modules/campaigns";

export async function CampaignProgress({
  campaign: { goalCents, raisedCents, gifts },
  locale,
}: {
  campaign: CampaignView;
  locale: string;
}) {
  const t = await getTranslations("Campaigns");
  const money = (cents: number) => formatUsd(cents, locale, { whole: true });
  const giftLine = (
    <p className="flex items-center gap-1.5 text-xs text-black/55">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="size-3.5 fill-red-500"
      >
        <path d="M12 21s-7.5-4.6-9.5-9.3C1.1 8.3 3.4 4.5 7 4.5c2.1 0 3.6 1.2 5 3 1.4-1.8 2.9-3 5-3 3.6 0 5.9 3.8 4.5 7.2C19.5 16.4 12 21 12 21z" />
      </svg>
      {t("gifts", { count: gifts })}
    </p>
  );
  if (!goalCents) return giftLine;
  const percent = Math.min(100, Math.floor((raisedCents / goalCents) * 100));

  return (
    <div className="flex flex-col gap-2 text-start">
      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="text-lg font-semibold">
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
        className="h-2 overflow-hidden rounded-full bg-black/[0.07]"
      >
        <div
          className="bg-lime-deep h-full rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>
      {giftLine}
    </div>
  );
}
