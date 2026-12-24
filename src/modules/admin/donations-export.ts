import ExcelJS from "exceljs";
import { db } from "@/lib/db";
import { localized } from "@/modules/campaigns";
import { CATEGORY_LABELS } from "@/modules/campaigns/categories";
import { requireAdmin } from "./access";
import { orderFor, whereFor, type DonationFilters } from "./donations";
import { FUND_LABELS, fundOf } from "./funds";

/** More rows than this should be split by date range. */
export const EXPORT_LIMIT = 50_000;

const dollars = (cents: number) => cents / 100;
const MONEY = '"$"#,##0.00';

/**
 * Every donation matching the admin list's filters, as an Excel workbook
 * for the accountant. Money is in dollars; "Net to cause" is what is left of
 * a paid gift after card and platform fees and refunds.
 */
export async function donationsWorkbook(filters: DonationFilters) {
  await requireAdmin("donations.view");
  const rows = await db().donation.findMany({
    where: whereFor(filters),
    orderBy: orderFor(filters),
    take: EXPORT_LIMIT,
    select: {
      id: true,
      createdAt: true,
      paidAt: true,
      status: true,
      donorName: true,
      isGuest: true,
      amountCents: true,
      feeCoveredCents: true,
      stripeFeeCents: true,
      stripeFeeRecordedAt: true,
      platformFeeCents: true,
      refundedCents: true,
      currency: true,
      purpose: true,
      giftType: true,
      giftQuantity: true,
      category: true,
      recurringGiftId: true,
      stripePaymentIntentId: true,
      receiptSentAt: true,
      donor: { select: { email: true } },
      campaign: { select: { title: true } },
    },
  });

  const book = new ExcelJS.Workbook();
  book.creator = "The Hope Good";
  book.created = new Date();
  const sheet = book.addWorksheet("Donations", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = [
    {
      header: "Created",
      key: "createdAt",
      width: 18,
      style: { numFmt: "yyyy-mm-dd hh:mm" },
    },
    {
      header: "Paid",
      key: "paidAt",
      width: 18,
      style: { numFmt: "yyyy-mm-dd hh:mm" },
    },
    { header: "Status", key: "status", width: 12 },
    { header: "Donor", key: "donor", width: 24 },
    { header: "Email", key: "email", width: 28 },
    { header: "Guest", key: "guest", width: 8 },
    { header: "Fund", key: "fund", width: 14 },
    { header: "Campaign", key: "campaign", width: 28 },
    { header: "Zakat category", key: "category", width: 20 },
    { header: "Quantity", key: "quantity", width: 10 },
    { header: "Monthly", key: "monthly", width: 9 },
    { header: "Gift", key: "gift", width: 12, style: { numFmt: MONEY } },
    {
      header: "Fees added by donor",
      key: "feeCovered",
      width: 12,
      style: { numFmt: MONEY },
    },
    { header: "Card fee", key: "cardFee", width: 12, style: { numFmt: MONEY } },
    { header: "Card fee final", key: "cardFeeFinal", width: 10 },
    {
      header: "Platform fee",
      key: "platformFee",
      width: 12,
      style: { numFmt: MONEY },
    },
    {
      header: "Refunded",
      key: "refunded",
      width: 12,
      style: { numFmt: MONEY },
    },
    { header: "Net to cause", key: "net", width: 13, style: { numFmt: MONEY } },
    { header: "Currency", key: "currency", width: 9 },
    { header: "Receipt sent", key: "receipt", width: 11 },
    { header: "Donation ID", key: "id", width: 28 },
    { header: "Stripe payment ID", key: "stripe", width: 30 },
  ];
  sheet.getRow(1).font = { bold: true };

  for (const row of rows) {
    const paid =
      row.status === "PAID" ||
      row.status === "REFUNDED" ||
      row.status === "DISPUTED";
    sheet.addRow({
      createdAt: row.createdAt,
      paidAt: row.paidAt ?? undefined,
      status: row.status,
      donor: row.donorName,
      email: row.donor.email,
      guest: row.isGuest ? "Yes" : "No",
      fund: FUND_LABELS[fundOf(row)],
      campaign: row.campaign
        ? localized(row.campaign.title, "en")
        : "General fund",
      category: row.category ? CATEGORY_LABELS[row.category] : "",
      quantity: row.giftQuantity ?? undefined,
      monthly: row.recurringGiftId ? "Yes" : "No",
      gift: dollars(row.amountCents),
      feeCovered: dollars(row.feeCoveredCents),
      cardFee: dollars(row.stripeFeeCents),
      cardFeeFinal: row.stripeFeeRecordedAt ? "Yes" : "Estimate",
      platformFee: dollars(row.platformFeeCents),
      refunded: dollars(row.refundedCents),
      net: paid
        ? dollars(
            row.amountCents +
              row.feeCoveredCents -
              row.stripeFeeCents -
              row.platformFeeCents -
              row.refundedCents,
          )
        : 0,
      currency: row.currency.toUpperCase(),
      receipt: row.receiptSentAt ? "Yes" : "No",
      id: row.id,
      stripe: row.stripePaymentIntentId ?? "",
    });
  }
  sheet.autoFilter = { from: "A1", to: { row: 1, column: sheet.columnCount } };

  return {
    buffer: await book.xlsx.writeBuffer(),
    count: rows.length,
    truncated: rows.length === EXPORT_LIMIT,
  };
}
