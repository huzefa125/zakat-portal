import { connection } from "next/server";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { DonateSection } from "@/components/donate-section";
import { SplitPage } from "@/components/split-page";

async function Form() {
  await connection();
  return <DonateSection />;
}

export default async function DonatePage() {
  const t = await getTranslations("Donate");
  const campaigns = await getTranslations("Campaigns");
  return (
    <main>
      <SplitPage
        title={t("heading")}
        intro={t("intro")}
        tag={campaigns("tag")}
        image="/images/children.jpg"
      >
        <Suspense fallback={<p>{t("working")}</p>}>
          <Form />
        </Suspense>
      </SplitPage>
    </main>
  );
}
