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
    return <p className="text-5xl sm:text-6xl">{t("first")}</p>;
  }
  return (
    <>
      <p className="text-7xl tracking-tight sm:text-8xl lg:text-9xl">
        {new Intl.NumberFormat(locale).format(count)}+
      </p>
      <p className="text-black/60">{t("label", { count })}</p>
    </>
  );
}
