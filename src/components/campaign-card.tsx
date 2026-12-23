import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { campaignImage } from "@/lib/campaign-image";
import type { CampaignView } from "@/modules/campaigns";
import { CampaignProgress } from "./campaign-progress";

/**
 * A campaign as a plain card, in the shadcn style: photo, a small category
 * badge, the title, who runs it, progress, and a full-width donate button.
 * The whole card opens the campaign.
 */
export async function CampaignCard({
  campaign,
  locale,
}: {
  campaign: CampaignView;
  locale: string;
}) {
  const [t, categories, meta] = await Promise.all([
    getTranslations("Campaigns"),
    getTranslations("Categories"),
    getTranslations("Meta"),
  ]);
  const href = `/campaigns/${campaign.slug}`;
  // An organization's campaign shows its type, others their category.
  const badge =
    campaign.byOrganization && campaign.type
      ? campaign.type.name
      : campaign.category
        ? categories(`items.${campaign.category}.name`)
        : t("tag");

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-black/10 bg-white shadow-sm transition hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-black/5">
        <Image
          src={campaignImage(campaign.slug, campaign.imageId)}
          alt=""
          fill
          sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
        />
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex flex-col gap-2">
          <span className="text-emerald-deep bg-emerald-deep/[0.07] self-start rounded-full px-2.5 py-0.5 text-xs font-medium">
            {badge}
          </span>
          <h3 className="line-clamp-2 text-base leading-snug font-semibold">
            {/* The link covers the whole card. */}
            <Link href={href} className="after:absolute after:inset-0">
              {campaign.title}
            </Link>
          </h3>
          <p className="truncate text-sm text-black/55">
            {t("by", { name: campaign.organization?.name ?? meta("title") })}
          </p>
        </div>

        <div className="mt-auto flex flex-col gap-4">
          <CampaignProgress campaign={campaign} locale={locale} />
          <span
            aria-hidden="true"
            className="bg-emerald-deep group-hover:bg-emerald flex h-10 items-center justify-center rounded-lg text-sm font-medium text-white transition"
          >
            {t("donate")}
          </span>
        </div>
      </div>
    </article>
  );
}
