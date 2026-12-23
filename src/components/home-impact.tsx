import Image from "next/image";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { DonorCount } from "./donor-count";
import { ArrowDot } from "./folder";

/**
 * The donor count beside the community illustration, on the illustration's
 * own cream: the number on a lime highlight like the statement under the
 * hero, rolling up as it scrolls into view.
 */
export function ImpactSection() {
  const t = useTranslations("Home.community");
  return (
    <section className="bg-canvas">
      <div className="container-page grid items-center gap-8 py-16 sm:py-20 lg:grid-cols-2 lg:gap-16">
        <div className="relative mx-auto aspect-square w-full max-w-md lg:max-w-none">
          <Image
            src="/images/illustrations/community.webp"
            alt=""
            fill
            sizes="(min-width: 1024px) 45vw, 90vw"
            className="object-cover mix-blend-multiply"
          />
        </div>
        <div className="text-center lg:text-start">
          <p className="text-ink/60 max-w-md text-base max-lg:mx-auto sm:text-lg">
            {t("text")}
          </p>
          <div className="mt-6">
            <Suspense fallback={<p className="h-20" />}>
              <DonorCount />
            </Suspense>
          </div>
          <Link
            href="/donate"
            className="group bg-emerald-deep hover:bg-emerald mt-10 inline-flex items-center gap-5 py-2 ps-6 pe-2 text-base font-medium text-white transition"
          >
            {t("action")}
            <ArrowDot className="bg-gold text-emerald-deep transition group-hover:scale-110" />
          </Link>
        </div>
      </div>
    </section>
  );
}
