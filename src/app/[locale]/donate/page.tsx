import Image from "next/image";
import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DonateSection } from "@/components/donate-section";
import { FeatureIcon } from "@/components/feature-icon";
import { EditorialHeader } from "@/components/page-header";

async function Form() {
  await connection();
  return <DonateSection />;
}

export default async function DonatePage() {
  const [t, campaigns, features] = await Promise.all([
    getTranslations("Donate"),
    getTranslations("Campaigns"),
    getTranslations("Home.features"),
  ]);
  return (
    <main className="bg-paper">
      <EditorialHeader
        kicker={campaigns("tag")}
        title={t("heading")}
        intro={t("intro")}
      />
      <div className="container-page grid items-start gap-10 pb-24 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-16">
        <div className="hero-rise border border-black/[0.07] bg-white p-6 shadow-[0_40px_80px_-56px_rgb(8_61_41/0.5)] [--delay:150ms] sm:p-10">
          <Suspense fallback={<p>{t("working")}</p>}>
            <Form />
          </Suspense>
        </div>

        <aside className="flex flex-col gap-8 lg:sticky lg:top-28">
          <figure className="flex flex-col gap-4 max-lg:hidden">
            <div className="relative aspect-[4/5] overflow-hidden">
              <Image
                src="/images/children.jpg"
                alt=""
                fill
                sizes="(min-width: 1024px) 440px, 100vw"
                className="hero-zoom object-cover"
              />
            </div>
            <figcaption className="font-display text-forest text-2xl leading-snug italic rtl:not-italic">
              {t("next.work.text")}
            </figcaption>
          </figure>
          <ul className="divide-y divide-black/10 border-y border-black/10">
            {(["secure", "receipt", "guest"] as const).map((key) => (
              <li key={key} className="flex items-start gap-4 py-5">
                <span className="text-forest mt-0.5">
                  <FeatureIcon name={key} plain />
                </span>
                <div>
                  <h2 className="text-base font-semibold">
                    {features(`${key}.title`)}
                  </h2>
                  <p className="mt-1 text-sm text-black/60">
                    {features(`${key}.text`)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </main>
  );
}
