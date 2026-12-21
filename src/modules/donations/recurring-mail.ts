import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { mailLayout } from "@/lib/mail-layout";
import { formatUsd } from "@/lib/money";
import type { RecurringNotice } from "@/lib/queue";
import { toLocale, translatorFor } from "@/lib/translate";
import { organisation, RECEIPT_TIME_ZONE } from "./receipt";

/** Notices that no longer make sense once the gift has moved on. */
function stale(kind: RecurringNotice["kind"], status: string) {
  if (kind === "upcoming") return status !== "ACTIVE";
  if (kind === "failed") return status === "CANCELED";
  return false;
}

/**
 * Emails the donor about their monthly gift, in the language they signed up
 * in. Returns "skipped" when the gift is gone or the notice is out of date.
 */
export async function sendRecurringNotice(
  notice: RecurringNotice,
  deliver: typeof sendMail = sendMail,
) {
  const gift = await db().recurringGift.findUnique({
    where: { id: notice.giftId },
    include: { donor: true },
  });
  if (!gift || stale(notice.kind, gift.status)) return "skipped" as const;

  const locale = toLocale(gift.language);
  const t = await translatorFor(locale, "Recurring");
  const categories = await translatorFor(locale, "Categories");
  const org = organisation();
  const site = process.env.SITE_URL || "http://localhost:3000";
  const values = {
    amount: formatUsd(gift.amountCents, locale),
    destination: gift.category
      ? categories(`items.${gift.category}.name`)
      : t("general"),
    date: gift.nextPaymentAt
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "long",
          timeZone: RECEIPT_TIME_ZONE,
        }).format(gift.nextPaymentAt)
      : "",
  };

  const subject = t(`email.${notice.kind}.subject`);
  await deliver({
    to: gift.donor.email,
    subject,
    ...mailLayout({
      locale,
      heading: subject,
      paragraphs: [
        t("email.greeting", { name: gift.donor.name }),
        t(`email.${notice.kind}.body`, values),
      ],
      button: { label: t("email.manage"), url: `${site}/my-donations` },
      footer: org.name,
    }),
  });
  return "sent" as const;
}
