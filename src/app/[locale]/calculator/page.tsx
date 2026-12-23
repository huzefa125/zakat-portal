import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { ZakatCalculator } from "@/components/zakat-calculator";
import { marketPrices } from "@/lib/market-prices";

export default async function CalculatorPage() {
  const t = await getTranslations("Calculator");
  return (
    <main>
      <PageHeader title={t("heading")} intro={t("intro")} />
      <div className="container-page pt-10 pb-16">
        <Suspense fallback={<p>{t("loading")}</p>}>
          <WithPrices />
        </Suspense>
      </div>
    </main>
  );
}

/** Today's gold, silver and currency prices, kept for an hour. */
async function WithPrices() {
  return <ZakatCalculator prices={await marketPrices()} />;
}
