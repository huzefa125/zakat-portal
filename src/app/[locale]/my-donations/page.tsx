import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmailReceiptButton } from "@/components/email-receipt-button";
import { MonthlyGiftCard } from "@/components/monthly-gift-card";
import { PageHeader } from "@/components/page-header";
import { Link } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { formatUsd } from "@/lib/money";
import {
  CALENDARS,
  formatGiftDate,
  giftsInYear,
  giftName,
  giftsOf,
  giftYears,
  monthlyGiftsOf,
  toCalendar,
  totalOf,
  yearLabel,
  type Calendar,
} from "@/modules/donations";
import { currentDonor } from "@/modules/donors/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("MyDonations");
  const meta = await getTranslations("Meta");
  return {
    title: `${t("heading")} | ${meta("title")}`,
    robots: { index: false },
  };
}

export default async function MyDonationsPage({
  searchParams,
}: PageProps<"/[locale]/my-donations">) {
  const t = await getTranslations("MyDonations");
  return (
    <main>
      <PageHeader
        title={t("heading")}
        intro={t("intro")}
        image="promise-receipt"
      />
      <div className="container-page pt-10 pb-20">
        <Suspense fallback={<p>{t("loading")}</p>}>
          <Gifts searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

const pill =
  "rounded-none px-4 py-2 text-sm transition aria-[current]:bg-forest aria-[current]:text-white hover:bg-black/5 aria-[current]:hover:bg-forest";

/** ?calendar=hijri&year=1447 picks the year shown; the newest is the default. */
async function Gifts({
  searchParams,
}: Pick<PageProps<"/[locale]/my-donations">, "searchParams">) {
  const donor = await currentDonor();
  if (!donor) redirect("/login?next=/my-donations");

  const t = await getTranslations("MyDonations");
  const receipt = await getTranslations("Receipt");
  const locale = (await getLocale()) as AppLocale;
  const query = await searchParams;
  const calendar = toCalendar(query.calendar);
  const [gifts, monthlyGifts] = await Promise.all([
    giftsOf(donor.id),
    monthlyGiftsOf(donor.id),
  ]);
  const categories = await getTranslations("Categories");
  const recurring = await getTranslations("Recurring");
  const monthly = monthlyGifts.length > 0 && (
    <section className="mx-auto mb-10 flex max-w-4xl flex-col gap-4">
      <h2 className="kicker">{t("monthly.heading")}</h2>
      <ul className="flex flex-col gap-3">
        {monthlyGifts.map((gift) => (
          <MonthlyGiftCard
            key={gift.id}
            id={gift.id}
            amountCents={gift.amountCents}
            destination={
              gift.category
                ? categories(`items.${gift.category}.name`)
                : recurring("general")
            }
            status={gift.status}
            nextDate={
              gift.nextPaymentAt
                ? formatGiftDate(gift.nextPaymentAt, locale, calendar)
                : null
            }
            sinceDate={formatGiftDate(gift.createdAt, locale, calendar)}
          />
        ))}
      </ul>
    </section>
  );

  if (!gifts.length) {
    return (
      <>
        {monthly}
        <div className="mx-auto flex max-w-lg flex-col items-center gap-5 border border-black/[0.08] bg-white p-10 text-center">
          <p className="text-lg">{t("empty")}</p>
          <p className="text-sm text-black/60">{t("guestNote")}</p>
          <Link href="/donate" className="btn-primary">
            {t("emptyAction")}
          </Link>
        </div>
      </>
    );
  }

  const years = giftYears(gifts, calendar);
  const asked = Number(query.year);
  const year = years.includes(asked) ? asked : years[0];
  const shown = giftsInYear(gifts, calendar, year);
  const period = await yearLabel(year, calendar, locale);
  const href = (next: { calendar?: Calendar; year?: number }) => ({
    pathname: "/my-donations",
    query: {
      calendar: next.calendar ?? calendar,
      ...(next.year ? { year: next.year } : {}),
    },
  });

  return (
    <>
      {monthly}
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <nav
            aria-label={t("calendar")}
            className="flex border border-black/10"
          >
            {CALENDARS.map((option) => (
              <Link
                key={option}
                href={href({ calendar: option })}
                aria-current={option === calendar ? "true" : undefined}
                className={pill}
              >
                {t(option)}
              </Link>
            ))}
          </nav>
          <nav aria-label={t("year")} className="flex flex-wrap gap-1">
            {await Promise.all(
              years.map(async (option) => (
                <Link
                  key={option}
                  href={href({ year: option })}
                  aria-current={option === year ? "true" : undefined}
                  className={pill}
                >
                  {await yearLabel(option, calendar, locale)}
                </Link>
              )),
            )}
          </nav>
        </div>

        <section className="bg-forest flex flex-wrap items-end justify-between gap-6 p-6 text-white sm:p-8">
          <div>
            <p className="text-sm text-white/70">
              {t("yearTotal", { period })}
            </p>
            <p className="mt-1 text-4xl">
              <bdi>{formatUsd(totalOf(shown), locale)}</bdi>
            </p>
            <p className="mt-1 text-sm text-white/70">
              {t("giftsCounted", { count: shown.length })}
            </p>
          </div>
          <a
            href={`/api/donations/statement?calendar=${calendar}&year=${year}&lang=${locale}`}
            className="btn-light"
          >
            {t("downloadStatement")}
          </a>
        </section>

        <ul className="flex flex-col gap-3">
          {shown.map((gift) => (
            <li
              key={gift.id}
              className="flex flex-wrap items-center justify-between gap-4 border border-black/[0.08] bg-white p-5"
            >
              <div className="flex min-w-0 flex-col gap-1">
                <p className="font-medium">
                  {giftName(gift, locale, {
                    general: receipt("general"),
                    giftType: (type, count) =>
                      receipt(`giftType.${type}`, { count }),
                    purpose: (purpose) => receipt(`purpose.${purpose}`),
                  })}
                </p>
                <p className="text-sm text-black/60">
                  {formatGiftDate(gift.date, locale, calendar)}
                  {gift.monthly && (
                    <span className="bg-lime/40 text-forest ms-2 px-2 py-0.5 text-xs font-semibold">
                      {t("monthly.tag")}
                    </span>
                  )}
                </p>
                <p className="text-xs text-black/50">
                  {receipt("receiptNumber")}: <bdi>{gift.id}</bdi>
                </p>
              </div>
              <div className="flex flex-col items-end gap-1 text-end">
                <p className="text-xl">
                  <bdi>{formatUsd(gift.totalCents, locale)}</bdi>
                </p>
                {gift.feeCoveredCents > 0 && (
                  <p className="text-xs text-black/50">
                    {t("feeIncluded", {
                      fee: formatUsd(gift.feeCoveredCents, locale),
                    })}
                  </p>
                )}
              </div>
              <div className="flex w-full flex-wrap gap-2 border-t border-black/5 pt-3">
                <a
                  href={`/api/donations/${encodeURIComponent(gift.id)}/receipt`}
                  className="btn-secondary px-4 py-2 text-sm"
                >
                  {t("downloadReceipt")}
                </a>
                <EmailReceiptButton donationId={gift.id} />
              </div>
            </li>
          ))}
        </ul>

        <p className="text-center text-sm text-black/50">{t("guestNote")}</p>
      </div>
    </>
  );
}
