import { z } from "zod";
import { privateDownloadUrl } from "@/lib/cloudinary";
import { db } from "@/lib/db";
import { formatUsd } from "@/lib/money";
import { requireOrgMember } from "@/modules/orgs/access";
import { fundBalances, PAYOUT_FUND_LABELS, PAYOUT_FUNDS } from "./balances";
import { notifyPayoutAdmins, notifyPayoutOrg } from "./notify";

const usd = (cents: number) => formatUsd(cents, "en");

export const payoutRequestSchema = z.object({
  fund: z.enum(PAYOUT_FUNDS, { error: "Choose a fund." }),
  /** Dollars as typed, such as "1,250.50". */
  amount: z
    .string()
    .trim()
    .transform((v) => v.replace(/[$,\s]/g, ""))
    .pipe(
      z
        .string()
        .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount, such as 500.")
        .transform((v) => Math.round(Number(v) * 100))
        .pipe(z.number().min(100, "Payouts start at $1.")),
    ),
  purpose: z
    .string()
    .trim()
    .min(5, "Say what the money is for.")
    .max(1000, "Keep it under 1,000 characters."),
});

/** As typed in the form; checked here. */
export type PayoutRequestInput = Record<"fund" | "amount" | "purpose", string>;

/** The portal's payouts page: balances per fund and every payout. */
export async function myPayouts() {
  const user = await requireOrgMember();
  const [org, balances, payouts] = await Promise.all([
    db().organization.findUniqueOrThrow({
      where: { id: user.organizationId },
      select: {
        status: true,
        bankAccountName: true,
        bankName: true,
        bankAccountLast4: true,
        bankAccountEnc: true,
      },
    }),
    fundBalances(user.organizationId),
    db().payout.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { requestedAt: "desc" },
      take: 200,
    }),
  ]);
  return {
    user,
    approved: org.status === "APPROVED",
    hasBank: Boolean(org.bankAccountEnc && org.bankName),
    bank: org.bankAccountEnc
      ? `${org.bankAccountName}, ${org.bankName}, ending ${org.bankAccountLast4}`
      : null,
    balances,
    payouts: payouts.map((p) => ({
      ...p,
      proofUrl: p.proofFileId ? proofLink(p.proofFileId) : null,
    })),
  };
}

function proofLink(fileId: string) {
  try {
    return privateDownloadUrl(fileId);
  } catch {
    return null;
  }
}

/**
 * An owner asks for money from one fund, up to what is available there.
 * Returns an error message, or null once the request is made.
 */
export async function requestPayout(input: PayoutRequestInput) {
  const user = await requireOrgMember(["OWNER"]);
  const parsed = payoutRequestSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0].message;
  const { fund, amount, purpose } = parsed.data;

  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
    select: {
      id: true,
      name: true,
      status: true,
      bankAccountName: true,
      bankName: true,
      bankAccountLast4: true,
      bankAccountEnc: true,
    },
  });
  if (org.status !== "APPROVED") {
    return "Only approved organizations can request payouts.";
  }
  if (!org.bankAccountEnc || !org.bankName) {
    return "Add your bank account to your application first.";
  }

  const result = await db().$transaction(async (tx) => {
    // One request at a time per organization, so two cannot both pass the
    // balance check.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`payout:${org.id}`}))`;
    const balance = (await fundBalances(org.id, tx)).find(
      (b) => b.fund === fund,
    )!;
    if (amount > balance.availableCents) {
      return {
        error:
          balance.availableCents > 0
            ? `You can request up to ${usd(balance.availableCents)} from ${PAYOUT_FUND_LABELS[fund]}.`
            : `Nothing is available in ${PAYOUT_FUND_LABELS[fund]} right now.`,
      };
    }
    const payout = await tx.payout.create({
      data: {
        organizationId: org.id,
        fund,
        amountCents: amount,
        purpose,
        requestedById: user.id,
        requestedByName: `${user.name} <${user.email}>`,
        bankSnapshot: `${org.bankAccountName}, ${org.bankName}, ending ${org.bankAccountLast4}`,
      },
    });
    return { payout };
  });
  if (!result.payout) return result.error;
  const payoutId = result.payout.id;

  const what = `${usd(amount)} from ${PAYOUT_FUND_LABELS[fund]}`;
  await Promise.all([
    notifyPayoutAdmins(
      "payouts.approve",
      payoutId,
      `Payout request: ${org.name}`,
      `${org.name} asked for ${what}.\n\nWhat it is for: ${purpose}\n\nIt needs a first approval.`,
    ),
    notifyPayoutOrg(
      org.id,
      "Payout requested",
      `We received your request for ${what}. Two people on our team approve each payout, then we send the money to your bank account. We will email you at each step.`,
    ),
  ]);
  return null;
}

/** An owner withdraws a request before anyone has approved it. */
export async function cancelPayout(id: string) {
  const user = await requireOrgMember(["OWNER"]);
  const { count } = await db().payout.updateMany({
    where: { id, organizationId: user.organizationId, status: "REQUESTED" },
    data: {
      status: "CANCELED",
      closedById: user.id,
      closedByName: `${user.name} <${user.email}>`,
      closedAt: new Date(),
    },
  });
  return count ? null : "This request can no longer be canceled.";
}
