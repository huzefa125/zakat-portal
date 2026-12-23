import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { mailLayout } from "@/lib/mail-layout";
import { formatUsd } from "@/lib/money";
import { QUEUES } from "@/lib/queue";
import { toLocale, translatorFor } from "@/lib/translate";
import { renderReceiptPdf } from "./receipt-pdf";

const CLAIM_MS = 10 * 60 * 1000;

/** Receipt dates are printed in the organisation's US time zone. */
export const RECEIPT_TIME_ZONE = "America/New_York";

/** The organisation's legal identity, required on a US donation receipt. */
export function organisation() {
  const name = process.env.ORG_NAME;
  const ein = process.env.ORG_EIN;
  if (!name || !ein) throw new Error("ORG_NAME and ORG_EIN must be set");
  return { name, ein };
}

type ReceiptDonation = Prisma.DonationGetPayload<{
  include: { donor: true; campaign: true };
}>;

/** The receipt PDF and email text for one donation, in its checkout language. */
export async function buildReceipt(
  donation: ReceiptDonation,
  render: typeof renderReceiptPdf = renderReceiptPdf,
) {
  const locale = toLocale(donation.language);
  const t = await translatorFor(locale, "Receipt");
  const org = organisation();
  const total = donation.amountCents + donation.feeCoveredCents;
  const titles = donation.campaign?.title as Record<string, string> | undefined;
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: RECEIPT_TIME_ZONE,
  }).format(donation.paidAt ?? donation.createdAt);

  const rows: [string, string][] = [
    [t("receiptNumber"), donation.id],
    [t("date"), date],
    [t("donor"), donation.donorName],
    donation.giftType && donation.giftQuantity
      ? [
          t("giftKind"),
          t(`giftType.${donation.giftType}`, {
            count: donation.giftQuantity,
          }),
        ]
      : [
          t("campaign"),
          titles?.[locale] ||
            titles?.en ||
            (donation.purpose
              ? t(`purpose.${donation.purpose}`)
              : t("general")),
        ],
    ...(donation.purpose && donation.campaign
      ? [[t("giftKind"), t(`purpose.${donation.purpose}`)] as [string, string]]
      : []),
    [t("gift"), formatUsd(donation.amountCents, locale)],
    ...(donation.feeCoveredCents
      ? [
          [t("fee"), formatUsd(donation.feeCoveredCents, locale)] as [
            string,
            string,
          ],
        ]
      : []),
    [t("total"), formatUsd(total, locale)],
  ];
  const pdf = await render(locale, {
    title: t("title"),
    organisation: `${org.name} · EIN ${org.ein}`,
    rows,
    statement: t("statement"),
  });

  const greeting = t("greeting", { name: donation.donorName });
  const body = t("body", { amount: formatUsd(total, locale) });
  return {
    pdf,
    filename: `receipt-${donation.id}.pdf`,
    mail: {
      to: donation.donor.email,
      subject: t("subject", { organisation: org.name }),
      ...mailLayout({
        locale,
        heading: t("title"),
        paragraphs: [greeting, body],
        rows,
        footer: org.name,
      }),
    },
  };
}

async function mailReceipt(
  donation: ReceiptDonation,
  deliver: typeof sendMail,
  render: typeof renderReceiptPdf,
) {
  const receipt = await buildReceipt(donation, render);
  await deliver({
    ...receipt.mail,
    attachments: [
      { filename: receipt.filename, content: Buffer.from(receipt.pdf) },
    ],
  });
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
    await mailReceipt(donation, deliver, render);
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
 * Emails another copy of a paid donation's receipt, when the donor asks for
 * one from My Donations. The first receipt's bookkeeping is left alone.
 */
export async function sendReceiptCopy(
  donationId: string,
  deliver: typeof sendMail = sendMail,
  render: typeof renderReceiptPdf = renderReceiptPdf,
) {
  const donation = await db().donation.findFirst({
    where: { id: donationId, status: "PAID" },
    include: { donor: true, campaign: true },
  });
  if (!donation) return "skipped" as const;
  await mailReceipt(donation, deliver, render);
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
