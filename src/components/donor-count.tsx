import { connection } from "next/server";
import { locale as rootLocale } from "next/root-params";
import { getTranslations } from "next-intl/server";
import { donorCount } from "@/modules/donations";

/** The big number in the community section: real donors with a paid gift. */
export async function DonorCount() {
  // Read at request time, so builds need no database.
  await connection();
  const t = await getTranslations("Home.community");
  const locale = (await rootLocale()) as string;
  const count = await donorCount();

  if (!count) {
    return (
      <p className="text-leaf text-5xl font-medium sm:text-7xl">{t("first")}</p>
    );
  }
  return (
    <>
      <p className="text-leaf text-7xl leading-none font-medium tracking-tight sm:text-8xl lg:text-9xl">
        {new Intl.NumberFormat(locale).format(count)}+
      </p>
      <p className="text-emerald-deep mt-3 max-w-2xl text-xl font-medium text-balance sm:text-3xl rtl:leading-normal">
        {t("label", { count })}
      </p>
    </>
  );
}
