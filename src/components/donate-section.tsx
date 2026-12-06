import { cacheLife } from "next/cache";
import { getSettings } from "@/lib/settings";
import { DonateForm } from "./donate-form";

async function feeSettings() {
  "use cache";
  cacheLife("minutes");
  const settings = await getSettings();
  return {
    percentBps: settings.feePercentBps,
    fixedCents: settings.feeFixedCents,
  };
}

export async function DonateSection({
  campaignSlug,
}: {
  campaignSlug?: string;
}) {
  return <DonateForm campaignSlug={campaignSlug} fee={await feeSettings()} />;
}
