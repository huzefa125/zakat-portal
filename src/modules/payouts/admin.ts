import { z } from "zod";
import type { PayoutStatus, Prisma } from "@/generated/prisma/client";
import {
  checkFile,
  deletePrivate,
  privateDownloadUrl,
  uploadPrivate,
} from "@/lib/cloudinary";
import { db } from "@/lib/db";
import { formatUsd } from "@/lib/money";
import { open } from "@/lib/secret-box";
import {
  can,
  isOwnOrganization,
  OWN_ORGANIZATION,
  requireAdmin,
  type AdminUser,
} from "@/modules/admin/access";
import { audit } from "@/modules/admin/audit";
import { fundBalances, PAYOUT_FUND_LABELS } from "./balances";
import { notifyPayoutAdmins, notifyPayoutOrg } from "./notify";

const usd = (cents: number) => formatUsd(cents, "en");
const who = (admin: AdminUser) => `${admin.name} <${admin.email}>`;
const CHANGED = "This payout changed meanwhile. Reload the page.";

/** The admin list's tabs: what each one shows. */
export const PAYOUT_VIEWS = {
  first: { label: "First approval", statuses: ["REQUESTED"] },
  final: { label: "Final approval", statuses: ["FIRST_APPROVED"] },
  transfer: { label: "To transfer", statuses: ["APPROVED"] },
  paid: { label: "Paid", statuses: ["PAID"] },
  closed: { label: "Rejected or canceled", statuses: ["REJECTED", "CANCELED"] },
  all: { label: "All", statuses: [] },
} as const satisfies Record<
  string,
  { label: string; statuses: readonly PayoutStatus[] }
>;
export type PayoutView = keyof typeof PAYOUT_VIEWS;

export const toPayoutView = (value: unknown): PayoutView =>
  typeof value === "string" && value in PAYOUT_VIEWS
    ? (value as PayoutView)
    : "first";

/** Payouts in one tab, newest first, with each tab's count. */
export async function listPayouts(view: PayoutView) {
  await requireAdmin("payouts.view");
  const statuses: readonly PayoutStatus[] = PAYOUT_VIEWS[view].statuses;
  const where: Prisma.PayoutWhereInput = statuses.length
    ? { status: { in: [...statuses] } }
    : {};
  const [rows, counts] = await Promise.all([
    db().payout.findMany({
      where,
      orderBy: { requestedAt: view === "paid" ? "desc" : "asc" },
      take: 300,
      include: { organization: { select: { name: true } } },
    }),
    db().payout.groupBy({ by: ["status"], _count: true }),
  ]);
  const byStatus = new Map(counts.map((c) => [c.status, c._count]));
  return {
    rows,
    counts: Object.fromEntries(
      Object.entries(PAYOUT_VIEWS).map(([key, v]) => [
        key,
        v.statuses.reduce((n, s) => n + (byStatus.get(s) ?? 0), 0),
      ]),
    ) as Record<PayoutView, number>,
  };
}

/** Payouts waiting on this admin, for the dashboard. */
export async function payoutsWaiting(admin: AdminUser | null) {
  const statuses: PayoutStatus[] = [];
  if (can(admin, "payouts.approve")) statuses.push("REQUESTED", "APPROVED");
  if (can(admin, "payouts.final")) statuses.push("FIRST_APPROVED");
  if (!statuses.length) return 0;
  return db().payout.count({ where: { status: { in: statuses } } });
}

/** One payout with everything the review page needs. */
export async function payoutDetail(id: string) {
  const admin = await requireAdmin("payouts.view");
  const payout = await db().payout.findUnique({
    where: { id },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          country: true,
          status: true,
          bankAccountName: true,
          bankName: true,
          bankAccountEnc: true,
          bankAccountLast4: true,
          bankCode: true,
          bankSwift: true,
        },
      },
    },
  });
  if (!payout) return null;
  const { bankAccountEnc, ...org } = payout.organization;
  const balance = (await fundBalances(org.id)).find(
    (b) => b.fund === payout.fund,
  )!;
  return {
    ...payout,
    organization: org,
    // The accountant needs the full number to make the transfer.
    bankAccountNumber:
      can(admin, "payouts.approve") && bankAccountEnc
        ? readNumber(bankAccountEnc)
        : null,
    proofUrl: payout.proofFileId ? link(payout.proofFileId) : null,
    balance,
    /** What this admin may do now; the actions check again. */
    allowed: {
      first: payout.status === "REQUESTED" && can(admin, "payouts.approve"),
      final:
        payout.status === "FIRST_APPROVED" &&
        can(admin, "payouts.final") &&
        payout.firstApprovedById !== admin.id,
      reject:
        (payout.status === "REQUESTED" && can(admin, "payouts.approve")) ||
        (["FIRST_APPROVED", "APPROVED"].includes(payout.status) &&
          can(admin, "payouts.final")),
      transfer: payout.status === "APPROVED" && can(admin, "payouts.approve"),
    },
    /** Shown when this admin gave the first approval. */
    ownFirstApproval:
      payout.status === "FIRST_APPROVED" &&
      payout.firstApprovedById === admin.id,
  };
}

export type PayoutDetail = NonNullable<
  Awaited<ReturnType<typeof payoutDetail>>
>;

function readNumber(sealed: string) {
  try {
    return open(sealed);
  } catch (error) {
    console.error("Could not read a bank account number", error);
    return null;
  }
}

function link(fileId: string) {
  try {
    return privateDownloadUrl(fileId);
  } catch {
    return null;
  }
}

const describe = (p: {
  amountCents: number;
  fund: keyof typeof PAYOUT_FUND_LABELS;
}) => `${usd(p.amountCents)} from ${PAYOUT_FUND_LABELS[p.fund]}`;

/** First approval, by someone with "payouts.approve". */
export async function approveFirst(id: string) {
  const admin = await requireAdmin("payouts.approve");
  const payout = await db().payout.findUnique({
    where: { id },
    include: { organization: { select: { name: true } } },
  });
  if (!payout || payout.status !== "REQUESTED") return CHANGED;
  if (await isOwnOrganization(admin, payout.organizationId)) {
    return OWN_ORGANIZATION;
  }
  const { count } = await db().payout.updateMany({
    where: { id, status: "REQUESTED" },
    data: {
      status: "FIRST_APPROVED",
      firstApprovedById: admin.id,
      firstApprovedByName: who(admin),
      firstApprovedAt: new Date(),
    },
  });
  if (!count) return CHANGED;
  await audit("payout.approve", id, { amountCents: payout.amountCents });
  await notifyPayoutAdmins(
    "payouts.final",
    id,
    `Payout needs final approval: ${payout.organization.name}`,
    `${admin.name} gave the first approval for ${describe(payout)} to ${payout.organization.name}. It needs a final approval from someone else.`,
  );
  return null;
}

/** Final approval, by someone else with "payouts.final". */
export async function approveFinal(id: string) {
  const admin = await requireAdmin("payouts.final");
  const payout = await db().payout.findUnique({
    where: { id },
    include: { organization: { select: { name: true } } },
  });
  if (!payout || payout.status !== "FIRST_APPROVED") return CHANGED;
  if (payout.firstApprovedById === admin.id) {
    return "You gave the first approval, so someone else has to give the final one.";
  }
  if (await isOwnOrganization(admin, payout.organizationId)) {
    return OWN_ORGANIZATION;
  }
  const { count } = await db().payout.updateMany({
    where: {
      id,
      status: "FIRST_APPROVED",
      firstApprovedById: { not: admin.id },
    },
    data: {
      status: "APPROVED",
      finalApprovedById: admin.id,
      finalApprovedByName: who(admin),
      finalApprovedAt: new Date(),
    },
  });
  if (!count) return CHANGED;
  await audit("payout.final", id, { amountCents: payout.amountCents });
  await Promise.all([
    notifyPayoutAdmins(
      "payouts.approve",
      id,
      `Payout approved, ready to transfer: ${payout.organization.name}`,
      `${describe(payout)} to ${payout.organization.name} has both approvals. Make the bank transfer, then record its reference and receipt.`,
    ),
    notifyPayoutOrg(
      payout.organizationId,
      "Payout approved",
      `Your payout of ${describe(payout)} is approved. We will send it to your bank account and email you the transfer reference.`,
    ),
  ]);
  return null;
}

/**
 * Rejects with a reason: a new request by someone who can give the first
 * approval, a later one by someone who can give the final approval. The
 * money becomes available to request again.
 */
export async function rejectPayout(id: string, reason: string) {
  const admin = await requireAdmin("payouts.view");
  const text = reason.trim().slice(0, 1000);
  if (!text) return "Write a reason for the organization.";
  const payout = await db().payout.findUnique({ where: { id } });
  if (!payout) return CHANGED;
  const allowed =
    payout.status === "REQUESTED"
      ? can(admin, "payouts.approve")
      : ["FIRST_APPROVED", "APPROVED"].includes(payout.status)
        ? can(admin, "payouts.final")
        : false;
  if (!allowed) return "You cannot reject this payout.";
  const { count } = await db().payout.updateMany({
    where: { id, status: payout.status },
    data: {
      status: "REJECTED",
      closedById: admin.id,
      closedByName: who(admin),
      closedAt: new Date(),
      rejectReason: text,
    },
  });
  if (!count) return CHANGED;
  await audit("payout.reject", id, { reason: text });
  await notifyPayoutOrg(
    payout.organizationId,
    "Payout not approved",
    `Your payout request of ${describe(payout)} was not approved.\n\nReason: ${text}\n\nThe amount is available to request again.`,
  );
  return null;
}

const transferSchema = z.object({
  reference: z
    .string()
    .trim()
    .min(3, "Enter the bank's transfer reference.")
    .max(120),
  sentAmount: z
    .string()
    .trim()
    .transform((v) => v.replace(/[,\s]/g, ""))
    .refine((v) => v === "" || /^\d{1,9}(\.\d{1,2})?$/.test(v), {
      message: "Enter the amount sent, such as 83000.",
    }),
  sentCurrency: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === "" || /^[A-Z]{3}$/.test(v), {
      message: "Use a 3-letter currency code, such as INR.",
    }),
});

/**
 * Records the bank transfer of an approved payout: its reference, the
 * receipt (PDF or image), and optionally what was sent in another currency.
 */
export async function recordTransfer(
  id: string,
  input: z.input<typeof transferSchema>,
  proof: File,
) {
  const admin = await requireAdmin("payouts.approve");
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const { reference, sentAmount, sentCurrency } = parsed.data;
  if (Boolean(sentAmount) !== Boolean(sentCurrency)) {
    return "Enter both the amount sent and its currency, or neither.";
  }
  const payout = await db().payout.findUnique({
    where: { id },
    include: { organization: { select: { name: true } } },
  });
  if (!payout || payout.status !== "APPROVED") return CHANGED;
  const checked = await checkFile(proof);
  if ("error" in checked) return checked.error;

  let fileId: string;
  try {
    fileId = await uploadPrivate(proof, "payout-proofs", checked.ext);
  } catch (error) {
    console.error("Payout proof upload failed", error);
    return "Could not upload the receipt. Try again.";
  }
  const { count } = await db().payout.updateMany({
    where: { id, status: "APPROVED" },
    data: {
      status: "PAID",
      paidById: admin.id,
      paidByName: who(admin),
      paidAt: new Date(),
      transferReference: reference,
      proofFileId: fileId,
      sentMinor: sentAmount ? Math.round(Number(sentAmount) * 100) : null,
      sentCurrency: sentCurrency || null,
    },
  });
  if (!count) {
    await deletePrivate(fileId);
    return CHANGED;
  }
  await audit("payout.paid", id, { reference });
  const sent = sentAmount
    ? ` (${Number(sentAmount).toLocaleString("en-US")} ${sentCurrency})`
    : "";
  await notifyPayoutOrg(
    payout.organizationId,
    "Payout sent",
    `We sent ${describe(payout)}${sent} to your bank account.\n\nTransfer reference: ${reference}\n\nThe bank receipt is in your portal.`,
  );
  return null;
}
