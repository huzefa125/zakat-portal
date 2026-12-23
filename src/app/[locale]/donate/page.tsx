import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DonateSection } from "@/components/donate-section";
import { FeatureIcon } from "@/components/feature-icon";

async function Form() {
  await connection();
  return <DonateSection />;
}

/** One simple column: a short heading, the form card, then three promises. */
export default async function DonatePage() {
  const [t, features] = await Promise.all([
    getTranslations("Donate"),
    getTranslations("Home.features"),
  ]);
  return (
    <main className="bg-canvas">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-5 pt-12 pb-24 sm:pt-16">
        <header className="flex flex-col gap-3 text-center">
          <h1 className="text-4xl leading-tight sm:text-5xl rtl:leading-normal">
            {t("heading")}
          </h1>
          <p className="mx-auto max-w-md text-black/60">{t("intro")}</p>
        </header>

        <div className="rounded-2xl border border-black/10 bg-white p-6 shadow-sm sm:p-8">
          <Suspense fallback={<p>{t("working")}</p>}>
            <Form />
          </Suspense>
        </div>

        <ul className="grid gap-4 sm:grid-cols-3">
          {(["secure", "receipt", "guest"] as const).map((key) => (
            <li key={key} className="flex items-start gap-3">
              <span className="text-emerald-deep mt-0.5">
                <FeatureIcon name={key} plain />
              </span>
              <div>
                <h2 className="text-sm font-semibold">
                  {features(`${key}.title`)}
                </h2>
                <p className="mt-0.5 text-xs text-black/55">
                  {features(`${key}.text`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
