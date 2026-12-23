import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ArrowDot, Folder } from "./folder";

function PhotoTile({
  href,
  image,
  tag,
  title,
}: {
  href: string;
  image: string;
  tag: string;
  title: string;
}) {
  return (
    <Folder tone="#3a3a36" className="h-72 lg:h-[16.5rem]">
      <Link
        href={href}
        className="group absolute inset-0 flex flex-col p-4 pt-7"
      >
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1024px) 220px, 50vw"
          className="object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/75" />
        <span className="relative text-xs text-white/85">{tag}</span>
        <span className="relative mt-auto text-xl leading-tight text-white">
          {title}
        </span>
      </Link>
    </Folder>
  );
}

/**
 * The centre card: square (a wide banner on phones), with the tab in the middle, so it reads as the
 * focal point between the two photo tiles. It ends in the same button as the
 * other call-to-action cards.
 */
function JoinTile({
  image,
  title,
  action,
}: {
  image: string;
  title: string;
  action: string;
}) {
  return (
    <Folder
      shape="center"
      tone="#3a3a36"
      className="aspect-square max-md:col-span-2 max-md:aspect-[16/10]"
    >
      <Link
        href="/signup"
        className="group absolute inset-0 flex flex-col p-4 pt-7"
      >
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1024px) 220px, (min-width: 768px) 33vw, 100vw"
          className="object-cover transition duration-500 group-hover:scale-105"
        />
        {/* Darker low down: the photo is busy where the text sits. */}
        <span className="absolute inset-0 bg-gradient-to-t from-black/90 from-20% via-black/55 via-55% to-black/5" />
        <span className="relative mt-auto text-center text-lg leading-snug text-balance text-white drop-shadow-sm xl:text-xl">
          {title}
        </span>
        <span className="relative mt-3 flex items-center justify-between rounded-none bg-white/15 py-1.5 ps-4 pe-1.5 text-sm text-white backdrop-blur transition group-hover:bg-white/25">
          {action}
          <ArrowDot className="bg-gold text-emerald-deep" />
        </span>
      </Link>
    </Folder>
  );
}

/** The five-column card collage under the home page heading. */
export function HeroBento() {
  const t = useTranslations("Home.bento");
  const home = useTranslations("Home");

  return (
    <div className="grid grid-flow-row-dense grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5 lg:items-end">
      {/* Phones: full width, so the text and button get room. */}
      <div className="flex flex-col gap-3 max-md:col-span-2">
        <Folder
          shape="down"
          tone="var(--color-forest)"
          className="h-72 max-md:h-auto max-md:min-h-60 lg:h-[19rem]"
        >
          <div className="relative flex flex-1 flex-col p-5 text-white">
            <svg
              viewBox="0 0 200 120"
              aria-hidden="true"
              className="absolute inset-x-0 top-0 w-full fill-none stroke-white/10"
              strokeWidth="14"
            >
              <path d="M-10 40c40-30 80 30 120 0s70-30 100-10" />
              <path d="M-10 80c40-30 80 30 120 0s70-30 100-10" />
            </svg>
            <p className="relative mt-6 text-5xl" dir="ltr">
              {t("statValue")}
            </p>
            <p className="relative mt-3 text-sm leading-snug text-white/80">
              {t("statText")}
            </p>
            <Link
              href="/donate"
              className="relative mt-auto flex items-center justify-between rounded-none bg-white/10 py-1.5 ps-4 pe-1.5 text-sm transition hover:bg-white/20"
            >
              {home("donate")}
              <ArrowDot className="bg-gold text-emerald-deep" />
            </Link>
          </div>
        </Folder>
        <div className="bg-emerald-deep folder-under folder-under-pair flex h-28 items-center gap-3 rounded-none px-5 pt-4 text-white max-md:h-32 max-md:pb-4">
          <svg
            viewBox="0 0 48 32"
            aria-hidden="true"
            className="w-11 shrink-0 fill-none stroke-current"
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M14 6v6M34 6v6M4 16c6 12 34 12 40 0" />
          </svg>
          <p className="text-xl leading-tight">{t("heard")}</p>
        </div>
      </div>

      <PhotoTile
        href="/campaigns"
        image="/images/girl-gift.jpg"
        tag={t("campaignsTag")}
        title={t("campaignsTitle")}
      />

      <JoinTile
        image="/images/meal.jpg"
        title={t("joinTitle")}
        action={t("joinAction")}
      />

      <PhotoTile
        href="/calculator"
        image="/images/kids-play.jpg"
        tag={t("calculatorTag")}
        title={t("calculatorTitle")}
      />

      <div className="flex flex-col gap-3 max-lg:col-span-2">
        <Folder
          shape="down"
          tone="var(--color-lime)"
          className="h-60 lg:h-[19rem]"
        >
          <Image
            src="/images/children.jpg"
            alt=""
            fill
            sizes="(min-width: 1024px) 220px, 100vw"
            className="object-cover opacity-90 mix-blend-multiply grayscale"
          />
          <svg
            viewBox="0 0 200 200"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="fill-lime-deep/70 absolute inset-0 size-full mix-blend-multiply"
          >
            <path d="M0 30c50-25 100 20 200-5v25C100 75 50 30 0 55z" />
            <path d="M0 120c50-25 100 20 200-5v20C100 160 50 115 0 140z" />
          </svg>
          <Link
            href="/campaigns"
            className="relative mx-4 mt-auto mb-4 flex items-center justify-between rounded-none bg-white/70 py-1.5 ps-4 pe-1.5 text-sm backdrop-blur transition hover:bg-white"
          >
            {t("explore")}
            <ArrowDot className="bg-emerald-deep text-white" />
          </Link>
        </Folder>
        <div className="bg-emerald-deep text-lime folder-under flex h-28 items-center gap-3 rounded-none px-5 pt-4">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="size-9 shrink-0 fill-none stroke-current"
            strokeWidth="1.8"
            strokeLinejoin="round"
          >
            <path d="M12 20s-7-4.4-8.6-8.7C2.2 8.2 4.3 5 7.4 5c1.9 0 3.3 1.1 4.6 2.8C13.3 6.1 14.7 5 16.6 5c3.1 0 5.2 3.2 4 6.3C19 15.6 12 20 12 20z" />
          </svg>
          <p className="text-xl leading-tight">{t("home")}</p>
        </div>
      </div>
    </div>
  );
}
