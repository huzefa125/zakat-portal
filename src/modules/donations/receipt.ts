import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { formatUsd } from "@/lib/money";
import { QUEUES } from "@/lib/queue";
import { toLocale, translatorFor } from "@/lib/translate";
import { escapeHtml, renderReceiptPdf } from "./receipt-pdf";

const CLAIM_MS = 10 * 60 * 1000;

/** The organisation's legal identity, required on a US donation receipt. */
function organisation() {
  const name = process.env.ORG_NAME;
  const ein = process.env.ORG_EIN;
  if (!name || !ein) throw new Error("ORG_NAME and ORG_EIN must be set");
  return { name, ein };
}

/**
 * Emails the receipt for one paid donation. Safe to run twice: a sent receipt
 * is skipped, and a claim stops two jobs sending at the same moment.
 */
export async function sendReceipt(
  donationId: string,
  deliver: typeof sendMail = sendMail,
  render: typeof renderReceiptPdf = renderReceiptPdf,
) {
  const { count } = await db().donation.updateMany({
    where: {
      id: donationId,
      status: "PAID",
      receiptSentAt: null,
      OR: [
        { receiptClaimedAt: null },
        { receiptClaimedAt: { lt: new Date(Date.now() - CLAIM_MS) } },
      ],
    },
    data: { receiptClaimedAt: new Date() },
  });
  if (!count) return "skipped" as const;

  try {
    const donation = await db().donation.findUniqueOrThrow({
      where: { id: donationId },
      include: { donor: true, campaign: true },
    });
    const locale = toLocale(donation.language);
    const t = await translatorFor(locale, "Receipt");
    const org = organisation();
    const total = donation.amountCents + donation.feeCoveredCents;
    const titles = donation.campaign?.title as
      Record<string, string> | undefined;
    const date = new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
      timeZone: "America/New_York",
    }).format(donation.paidAt ?? donation.createdAt);

    const pdf = await render(locale, {
      title: t("title"),
      organisation: `${org.name} · EIN ${org.ein}`,
      rows: [
        [t("receiptNumber"), donation.id],
        [t("date"), date],
        [t("donor"), donation.donorName],
        [t("campaign"), titles?.[locale] || titles?.en || t("general")],
        [t("gift"), formatUsd(donation.amountCents, locale)],
        [t("fee"), formatUsd(donation.feeCoveredCents, locale)],
        [t("total"), formatUsd(total, locale)],
      ],
      statement: t("statement"),
    });

    const greeting = t("greeting", { name: donation.donorName });
    const body = t("body", { amount: formatUsd(total, locale) });
    await deliver({
      to: donation.donor.email,
      subject: t("subject", { organisation: org.name }),
      text: `${greeting}\n\n${body}\n\n${org.name}`,
      html: `<div dir="${locale === "en" ? "ltr" : "rtl"}"><p>${escapeHtml(greeting)}</p><p>${escapeHtml(body)}</p><p><bdi>${escapeHtml(org.name)}</bdi></p></div>`,
      attachments: [
        { filename: `receipt-${donation.id}.pdf`, content: Buffer.from(pdf) },
      ],
    });
  } catch (error) {
    await db().donation.update({
      where: { id: donationId },
      data: { receiptClaimedAt: null },
    });
    throw error;
  }

  await db().donation.update({
    where: { id: donationId },
    data: { receiptSentAt: new Date() },
  });
  return "sent" as const;
}

/**
 * Paid donations still without a receipt after ten minutes, and with no
 * receipt job waiting or running, so a backlog is not queued twice.
 */
export async function unsentReceiptIds() {
  const rows = await db().donation.findMany({
    where: {
      status: "PAID",
      receiptSentAt: null,
      paidAt: { lt: new Date(Date.now() - CLAIM_MS) },
    },
    select: { id: true },
    take: 500,
  });
  if (!rows.length) return [];
  const ids = rows.map((row) => row.id);
  const live = await db().$queryRaw<{ id: string }[]>`
    SELECT data->>'donationId' AS id FROM pgboss.job
    WHERE name = ${QUEUES.sendReceipt}
      AND state IN ('created', 'retry', 'active')
      AND data->>'donationId' = ANY(${ids})`;
  const queued = new Set(live.map((row) => row.id));
  return ids.filter((id) => !queued.has(id));
}
