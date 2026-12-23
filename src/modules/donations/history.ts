import type { GiftPurpose, GiftType } from "@/generated/prisma/client";
import type { AppLocale } from "@/i18n/routing";
import { db } from "@/lib/db";
import { formatUsd } from "@/lib/money";
import { translatorFor } from "@/lib/translate";
import { organisation, RECEIPT_TIME_ZONE } from "./receipt";
import { renderReceiptPdf } from "./receipt-pdf";

export const CALENDARS = ["gregorian", "hijri"] as const;
export type Calendar = (typeof CALENDARS)[number];

export function toCalendar(value: unknown): Calendar {
  return value === "hijri" ? "hijri" : "gregorian";
}

/** Intl's name for each calendar. Umm al-Qura is the common Hijri reckoning. */
const intlCalendar: Record<Calendar, string> = {
  gregorian: "gregory",
  hijri: "islamic-umalqura",
};

/** The year a date falls in, in the organisation's time zone. */
export function yearOf(date: Date, calendar: Calendar) {
  const year = new Intl.DateTimeFormat("en-u-nu-latn", {
    calendar: intlCalendar[calendar],
    year: "numeric",
    timeZone: RECEIPT_TIME_ZONE,
  })
    .formatToParts(date)
    .find((part) => part.type === "year")?.value;
  return Number.parseInt(year ?? "", 10);
}

/** A date written in the page's language and the chosen calendar. */
export function formatGiftDate(
  date: Date,
  locale: AppLocale,
  calendar: Calendar,
) {
  return new Intl.DateTimeFormat(locale, {
    calendar: intlCalendar[calendar],
    dateStyle: "long",
    timeZone: RECEIPT_TIME_ZONE,
  }).format(date);
}

export type Gift = {
  id: string;
  date: Date;
  campaignTitle: Record<string, string> | null;
  giftType: GiftType | null;
  giftQuantity: number | null;
  purpose: GiftPurpose | null;
  amountCents: number;
  feeCoveredCents: number;
  totalCents: number;
  /** One month of a monthly gift. */
  monthly: boolean;
};

/** A donor never sees more than this many gifts, newest first. */
const MAX_GIFTS = 5000;

/**
 * Paid gifts made while signed in to this account, newest first. Gifts made
 * as a guest are left out, even when the email matches.
 */
export async function giftsOf(userId: string): Promise<Gift[]> {
  const rows = await db().donation.findMany({
    where: { status: "PAID", isGuest: false, donor: { userId } },
    orderBy: [{ paidAt: "desc" }, { createdAt: "desc" }],
    take: MAX_GIFTS,
    select: {
      id: true,
      paidAt: true,
      createdAt: true,
      amountCents: true,
      feeCoveredCents: true,
      giftType: true,
      giftQuantity: true,
      purpose: true,
      recurringGiftId: true,
      campaign: { select: { title: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    date: row.paidAt ?? row.createdAt,
    campaignTitle:
      (row.campaign?.title as Record<string, string> | undefined) ?? null,
    giftType: row.giftType,
    giftQuantity: row.giftQuantity,
    purpose: row.purpose,
    amountCents: row.amountCents,
    feeCoveredCents: row.feeCoveredCents,
    totalCents: row.amountCents + row.feeCoveredCents,
    monthly: row.recurringGiftId !== null,
  }));
}

/** One of this account's paid gifts, or null if it is not theirs. */
export async function ownGift(userId: string, donationId: string) {
  return db().donation.findFirst({
    where: {
      id: donationId,
      status: "PAID",
      isGuest: false,
      donor: { userId },
    },
    include: { donor: true, campaign: true },
  });
}

/** The years that hold at least one gift, newest first. */
export function giftYears(gifts: Gift[], calendar: Calendar) {
  return [...new Set(gifts.map((gift) => yearOf(gift.date, calendar)))].sort(
    (a, b) => b - a,
  );
}

export function giftsInYear(gifts: Gift[], calendar: Calendar, year: number) {
  return gifts.filter((gift) => yearOf(gift.date, calendar) === year);
}

export const totalOf = (gifts: Gift[]) =>
  gifts.reduce((sum, gift) => sum + gift.totalCents, 0);

/** "2026", or "1447 AH" in the page's language. */
export async function yearLabel(
  year: number,
  calendar: Calendar,
  locale: AppLocale,
) {
  const t = await translatorFor(locale, "MyDonations");
  const number = new Intl.NumberFormat(locale, { useGrouping: false }).format(
    year,
  );
  return calendar === "hijri" ? t("hijriYear", { year: number }) : number;
}

/** The words for a gift's purpose, from the Receipt translations. */
export type GiftWords = {
  general: string;
  /** "Zakat al-Fitr (4 people)" and the like. */
  giftType: (type: GiftType, count: number) => string;
  /** "Zakat" or "Sadaqah". */
  purpose: (purpose: GiftPurpose) => string;
};

/** "Zakat al-Fitr (4 people)", the campaign's title, or "General Zakat". */
export function giftName(
  gift: Pick<Gift, "campaignTitle" | "giftType" | "giftQuantity" | "purpose">,
  locale: AppLocale,
  words: GiftWords,
) {
  if (gift.giftType && gift.giftQuantity) {
    return words.giftType(gift.giftType, gift.giftQuantity);
  }
  return (
    gift.campaignTitle?.[locale] ||
    gift.campaignTitle?.en ||
    (gift.purpose ? words.purpose(gift.purpose) : words.general)
  );
}

/**
 * A PDF listing every paid gift this account made in one year, with the
 * total. Written in the language the donor is reading the site in.
 */
export async function annualStatement(
  user: { id: string; name: string; email: string },
  calendar: Calendar,
  year: number,
  locale: AppLocale,
  render: typeof renderReceiptPdf = renderReceiptPdf,
) {
  const gifts = giftsInYear(await giftsOf(user.id), calendar, year).reverse();
  const t = await translatorFor(locale, "MyDonations");
  const receipt = await translatorFor(locale, "Receipt");
  const org = organisation();
  const period = await yearLabel(year, calendar, locale);
  const money = (cents: number) => formatUsd(cents, locale);

  const pdf = await render(locale, {
    title: t("statementTitle", { period }),
    organisation: `${org.name} · EIN ${org.ein}`,
    rows: [
      [receipt("donor"), user.name],
      [t("email"), user.email],
      [t("period"), period],
      [t("giftCount"), new Intl.NumberFormat(locale).format(gifts.length)],
      [receipt("total"), money(totalOf(gifts))],
    ],
    table: {
      head: [
        receipt("date"),
        receipt("receiptNumber"),
        receipt("campaign"),
        receipt("total"),
      ],
      rows: gifts.map((gift) => [
        formatGiftDate(gift.date, locale, calendar),
        gift.id,
        giftName(gift, locale, {
          general: receipt("general"),
          giftType: (type, count) => receipt(`giftType.${type}`, { count }),
          purpose: (purpose) => receipt(`purpose.${purpose}`),
        }),
        money(gift.totalCents),
      ]),
    },
    statement: receipt("statement"),
  });
  const suffix = calendar === "hijri" ? `${year}-ah` : String(year);
  return { pdf, filename: `giving-statement-${suffix}.pdf` };
}
