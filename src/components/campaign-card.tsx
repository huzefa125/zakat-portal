import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { campaignImage } from "@/lib/campaign-image";
import type { CampaignView } from "@/modules/campaigns";
import { CampaignProgress } from "./campaign-progress";

/**
 * A campaign, set like a magazine story: photo, kicker, serif title.
 * `wide` is the lead story: the photo beside the text, larger type.
 */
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
  // An organization's campaign shows its type, others their category.
  const kicker =
    campaign.byOrganization && campaign.type
      ? campaign.type.name
      : campaign.category
        ? categories(`items.${campaign.category}.name`)
        : t("tag");

  return (
    <article
      className={`group flex h-full flex-col gap-5 ${wide ? "md:grid md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] md:items-center md:gap-12" : ""}`}
    >
      <Link
        href={href}
        tabIndex={-1}
        aria-hidden="true"
        className={`relative block overflow-hidden bg-black/5 ${wide ? "aspect-[4/3] md:aspect-[5/4]" : "aspect-[4/3]"}`}
      >
        <Image
          src={campaignImage(campaign.slug, campaign.imageId)}
          alt=""
          fill
          sizes={
            wide
              ? "(min-width: 768px) 720px, 100vw"
              : "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
          }
          className="object-cover transition duration-700 ease-out group-hover:scale-[1.04]"
        />
      </Link>
      <div className="flex flex-1 flex-col gap-3">
        <p className="kicker">{kicker}</p>
        <h3
          className={`font-display text-forest leading-tight rtl:leading-normal ${wide ? "text-4xl sm:text-5xl" : "text-2xl"}`}
        >
          <Link
            href={href}
            className="bg-[linear-gradient(currentColor,currentColor)] bg-[length:0%_1px] bg-left-bottom bg-no-repeat transition-[background-size] duration-500 group-hover:bg-[length:100%_1px] rtl:bg-right-bottom"
          >
            {campaign.title}
          </Link>
        </h3>
        <p
          className={`text-black/60 ${wide ? "line-clamp-4 text-lg" : "line-clamp-2 flex-1 text-sm"}`}
        >
          {campaign.description}
        </p>
        <div className={wide ? "mt-2" : "mt-1"}>
          <CampaignProgress campaign={campaign} locale={locale} />
        </div>
        {wide ? (
          <Link href={href} className="btn-primary mt-3 self-start px-8 py-3.5">
            {t("give")}
          </Link>
        ) : (
          <Link
            href={href}
            className="text-forest mt-1 inline-flex items-center gap-2 self-start text-sm font-semibold"
          >
            {t("give")}
            <ArrowRight
              aria-hidden
              className="size-4 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
            />
          </Link>
        )}
      </div>
    </article>
  );
}
