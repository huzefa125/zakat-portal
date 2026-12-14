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
  const categories = await getTranslations("Categories");
  const href = `/campaigns/${campaign.slug}`;

  return (
    <article
      className={`group flex h-full flex-col gap-4 rounded-none border border-black/[0.08] bg-white p-3 transition hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgb(0_0_0/0.35)] ${wide ? "md:flex-row md:gap-8" : ""}`}
    >
      <div
        className={`relative aspect-[16/10] overflow-hidden rounded-none ${wide ? "md:aspect-auto md:min-h-96 md:w-1/2" : ""}`}
      >
        <Image
          src={campaignImage(campaign.slug, campaign.imageId)}
          alt=""
          fill
          sizes={
            wide
              ? "(min-width: 768px) 560px, 100vw"
              : "(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          }
          className="object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="text-forest absolute start-3 top-3 rounded-none bg-white/90 px-3 py-1 text-xs font-medium">
          {/* An organization's campaign shows its type, others their category. */}
          {campaign.byOrganization && campaign.type
            ? campaign.type.name
            : campaign.category
              ? categories(`items.${campaign.category}.name`)
              : t("tag")}
        </span>
      </div>
      <div
        className={`flex flex-1 flex-col gap-3 px-2 pb-2 ${wide ? "md:justify-center md:py-6 md:pe-8" : ""}`}
      >
        <h3 className={`leading-snug ${wide ? "text-3xl" : "text-xl"}`}>
          <Link href={href}>{campaign.title}</Link>
        </h3>
        <p
          className={`line-clamp-2 flex-1 text-sm text-black/55 ${wide ? "md:flex-none" : ""}`}
        >
          {campaign.description}
        </p>
        <CampaignProgress campaign={campaign} locale={locale} />
        <Link
          href={href}
          className={`btn-primary mt-1 py-3.5 ${wide ? "md:max-w-xs" : ""}`}
        >
          {t("give")}
        </Link>
      </div>
    </article>
  );
}
