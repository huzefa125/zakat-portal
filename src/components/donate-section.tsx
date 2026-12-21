import { cacheLife, cacheTag } from "next/cache";
import { getSettings, SETTINGS_TAG } from "@/lib/settings";
import { DonateForm } from "./donate-form";

async function priceSettings() {
  "use cache";
  cacheLife("minutes");
  cacheTag(SETTINGS_TAG);
  const settings = await getSettings();
  return {
    fee: {
      percentBps: settings.feePercentBps,
      fixedCents: settings.feeFixedCents,
      platformBps: settings.platformFeeBps,
    },
    limits: {
      minCents: settings.minDonationCents,
      maxCents: settings.maxDonationCents,
    },
    prices: {
      fitrCents: settings.fitrCents,
      fidyaCents: settings.fidyaCents,
      kaffarahMealCents: settings.kaffarahMealCents,
    },
  };
}

/**
 * The donate form. Zakat al-Fitr, Fidya and Kaffarah are offered only on the
 * general donate page, since they go to the general fund.
 */
export async function DonateSection({
  campaignSlug,
}: {
  campaignSlug?: string;
}) {
  const { fee, limits, prices } = await priceSettings();
  return (
    <DonateForm
      campaignSlug={campaignSlug}
      fee={fee}
      limits={limits}
      prices={campaignSlug ? undefined : prices}
    />
  );
}
