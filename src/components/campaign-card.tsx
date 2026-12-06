import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { campaignImage } from "@/lib/campaign-image";
import type { CampaignView } from "@/modules/campaigns";
import { CampaignProgress } from "./campaign-progress";

/** `wide` lays the photo beside the text, for when there is only one. */
export async function CampaignCard({
  campaign,
  locale,
  wide = false,
}: {
  campaign: CampaignView;
  locale: string;
  wide?: boolean;
}) {
  const t = await getTranslations("Campaigns");
  const href = `/campaigns/${campaign.slug}`;

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-3xl rounded-ss-md bg-white shadow-[0_10px_40px_-20px_rgb(0_0_0/0.25)] transition hover:-translate-y-1 hover:shadow-[0_20px_50px_-20px_rgb(0_0_0/0.3)] ${wide ? "md:flex-row" : ""}`}
    >
      <div
        className={`relative aspect-[4/3] overflow-hidden ${wide ? "md:aspect-auto md:min-h-96 md:w-1/2" : ""}`}
      >
        <Image
          src={campaignImage(campaign.slug)}
          alt=""
          fill
          sizes={
            wide
              ? "(min-width: 768px) 560px, 100vw"
              : "(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          }
          className="object-cover transition duration-500 group-hover:scale-105"
        />
      </div>
      <div
        className={`flex flex-1 flex-col gap-4 p-6 ${wide ? "md:justify-center md:p-10" : ""}`}
      >
        <h3 className={`font-bold ${wide ? "text-3xl" : "text-2xl"}`}>
          <Link href={href}>{campaign.title}</Link>
        </h3>
        <p
          className={`line-clamp-3 flex-1 text-black/55 ${wide ? "md:flex-none" : ""}`}
        >
          {campaign.description}
        </p>
        <CampaignProgress campaign={campaign} locale={locale} />
        <Link
          href={href}
          className={`btn-primary mt-1 text-xs ${wide ? "self-start" : ""}`}
        >
          {t("give")}
        </Link>
      </div>
    </article>
  );
}
