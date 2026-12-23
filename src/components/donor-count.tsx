import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { donorCount } from "@/modules/donations";
import { CountUp } from "./ui/count-up";

/**
 * The line in the community section: real donors with a paid gift, the
 * number on a lime highlight like the statement under the hero.
 */
export async function DonorCount() {
  // Read at request time, so builds need no database.
  await connection();
  const t = await getTranslations("Home.community");
  const locale = (await rootLocale()) as string;
  const count = await donorCount();

  return (
    <h2 className="max-w-xl text-4xl leading-tight text-balance max-lg:mx-auto sm:text-5xl xl:text-6xl rtl:leading-normal">
      {count ? (
        <>
          <mark
            dir="ltr"
            className="bg-lime text-ink inline-flex items-center rounded-none px-3 py-1.5 leading-none"
          >
            {/* Rolls up from zero as it scrolls into view. */}
            <CountUp to={count} locale={locale} />
            <span className="leading-none">+</span>
          </mark>{" "}
          {t("label", { count })}
        </>
      ) : (
        t("first")
      )}
    </h2>
  );
}
