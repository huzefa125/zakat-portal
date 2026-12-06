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
  if (!goalCents) return null;
  const t = await getTranslations("Campaigns");
  const percent = Math.min(100, Math.floor((raisedCents / goalCents) * 100));
  const money = (cents: number) => formatUsd(cents, locale, { whole: true });

  return (
    <div className="flex flex-col gap-2 text-start">
      <div
        role="progressbar"
        aria-label={t("progress")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="bg-brand-100 h-2.5 overflow-hidden rounded-full"
      >
        <div
          className="bg-ink h-full rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="text-lg font-bold">
          {t("raised", { amount: money(raisedCents) })}
        </span>
        <span className="text-black/55">
          {t("goal", { amount: money(goalCents) })}
        </span>
      </p>
      <p className="text-xs text-black/55">{t("gifts", { count: gifts })}</p>
    </div>
  );
}
