import Image from "next/image";
import type { CSSProperties } from "react";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DonorCount } from "./donor-count";

// Round photos in a row over the count: [image, size, crop].
const portraits = [
  ["/images/girl-gift.jpg", "size-16 sm:size-24", "object-center"],
  ["/images/children.jpg", "size-24 sm:size-40", "object-[40%_30%]"],
  ["/images/meal.jpg", "size-20 sm:size-32", "object-center"],
  ["/images/kids-play.jpg", "size-24 sm:size-40", "object-[60%_40%]"],
  ["/images/mosque.jpg", "size-20 sm:size-32", "object-center"],
  ["/images/hero-mosque.jpg", "size-16 sm:size-24", "object-[30%_60%]"],
] as const;

/**
 * The donor count, large, under a row of round photos that
 * pop in one after another as the section scrolls into view.
 */
export function ImpactSection() {
  const t = useTranslations("Home.community");
  return (
    <section className="relative isolate overflow-hidden pt-12 pb-20">
      <div className="container-page flex flex-col items-center text-center">
        <ul
          aria-hidden="true"
          className="flex items-center justify-center gap-3 sm:gap-6"
        >
          {portraits.map(([src, size, crop], i) => (
            <li
              key={src}
              className={`pop-in relative shrink-0 overflow-hidden rounded-full shadow-[0_16px_30px_-18px_rgb(8_61_41/0.6)] ${size} ${i === 0 || i === 5 ? "max-sm:hidden" : ""}`}
              style={{ "--i": i } as CSSProperties}
            >
              <Image
                src={src}
                alt=""
                fill
                sizes="160px"
                className={`object-cover ${crop}`}
              />
            </li>
          ))}
        </ul>

        <p className="mt-10 max-w-xl text-lg text-black/60 sm:text-xl">
          {t("text")}
        </p>
        <div className="mt-2 flex flex-col items-center">
          <Suspense fallback={<p className="h-40" />}>
            <DonorCount />
          </Suspense>
        </div>
        <Link href="/donate" className="btn-primary mt-10 px-8 py-4 text-base">
          {t("action")}
        </Link>
      </div>
    </section>
  );
}
