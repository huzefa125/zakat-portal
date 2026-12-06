import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/page-header";
import { ZakatCalculator } from "@/components/zakat-calculator";

export default async function CalculatorPage() {
  const t = await getTranslations("Calculator");
  return (
    <main>
      <PageHeader
        title={t("heading")}
        intro={t("intro")}
        image="/images/mosque.jpg"
      />
      <div className="container-page pt-2 pb-16">
        <ZakatCalculator />
      </div>
    </main>
  );
}
