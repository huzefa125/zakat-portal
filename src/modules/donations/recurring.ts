import { z } from "zod";
import type {
  Prisma,
  RecurringGift,
  RecurringStatus,
} from "@/generated/prisma/client";
import { routing } from "@/i18n/routing";
import { db } from "@/lib/db";
import { enqueueRecurringNotice, type RecurringNotice } from "@/lib/queue";
import { getSettings } from "@/lib/settings";
import { toLocale, translatorFor } from "@/lib/translate";
import { categorySlug, ZAKAT_CATEGORIES } from "@/modules/campaigns/categories";
import { GIFT_PURPOSES, purposeSlug } from "./gift-types";
import {
  CheckoutRejected,
  normalizeEmail,
  type SignedInDonor,
} from "./checkout";
import type { RecurringGateway, SubscriptionState } from "./recurring-stripe";

type Tx = Prisma.TransactionClient;

export const recurringSchema = z.object({
  checkoutId: z.uuid(),
  /** Charged each month; fees come out of it. */
  amountCents: z.int().positive(),
  /** A Zakat category, or none for the general fund. */
  category: z.enum(ZAKAT_CATEGORIES).nullish(),
  /** Zakat or Sadaqah. */
  purpose: z.enum(GIFT_PURPOSES).nullish(),
  language: z.enum(routing.locales),
});

export type RecurringInput = z.infer<typeof recurringSchema>;

const PAGE_LIFETIME_MS = 60 * 60 * 1000;

function site() {
  return process.env.SITE_URL || "http://localhost:3000";
}

/** Checks an amount against the same limits as a one-time gift. */
async function checkAmount(amountCents: number) {
  const settings = await getSettings();
  if (
    amountCents < settings.minDonationCents ||
    amountCents > settings.maxDonationCents
  ) {
    throw new CheckoutRejected("AMOUNT_OUT_OF_RANGE");
  }
}

/** The line on Stripe's page, e.g. "Monthly gift: The poor". */
async function giftLabel(
  gift: Pick<RecurringGift, "language" | "category" | "purpose">,
) {
  const locale = toLocale(gift.language);
  const t = await translatorFor(locale, "Recurring");
  const categories = await translatorFor(locale, "Categories");
  const receipt = await translatorFor(locale, "Receipt");
  return t("lineName", {
    destination: gift.category
      ? categories(`items.${gift.category}.name`)
      : gift.purpose
        ? receipt(`purpose.${gift.purpose}`)
        : t("general"),
  });
}

/**
 * Starts a monthly gift for a signed-in donor and returns Stripe's page to
 * finish it. Retrying with the same checkoutId reuses the same gift.
 */
export async function startRecurring(
  input: RecurringInput,
  donor: SignedInDonor,
  gateway: RecurringGateway,
) {
  await checkAmount(input.amountCents);
  const address = normalizeEmail(donor.email);
  const purpose = input.purpose ?? null;
  // The eight categories are for Zakat; Sadaqah goes to the general fund.
  const category = purpose === "SADAQAH" ? null : (input.category ?? null);

  const gift = await db().$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${address}))`;
    const record = await tx.donor.upsert({
      where: { email: address },
      create: {
        email: address,
        name: donor.name,
        language: input.language,
        userId: donor.userId,
        emailVerifiedAt: new Date(),
      },
      update: {
        userId: donor.userId,
        emailVerifiedAt: new Date(),
        language: input.language,
      },
    });
    const existing = await tx.recurringGift.findUnique({
      where: { checkoutId: input.checkoutId },
    });
    if (existing) {
      const same =
        existing.status === "INCOMPLETE" &&
        existing.donorId === record.id &&
        existing.amountCents === input.amountCents &&
        existing.category === category &&
        existing.purpose === purpose;
      if (!same) throw new CheckoutRejected("CHECKOUT_CONFLICT");
      return existing;
    }
    return tx.recurringGift.create({
      data: {
        donorId: record.id,
        checkoutId: input.checkoutId,
        amountCents: input.amountCents,
        category,
        purpose,
        language: input.language,
      },
    });
  });

  if (gift.stripeCheckoutSessionId) {
    const open = await gateway.pageUrl(gift.stripeCheckoutSessionId);
    if (!open) throw new CheckoutRejected("CHECKOUT_CONFLICT");
    return { giftId: gift.id, url: open };
  }

  const customerId = await customerFor(gift.donorId, donor, gateway);
  const back = new URLSearchParams({
    amount: String(gift.amountCents / 100),
    monthly: "1",
    ...(gift.purpose ? { purpose: purposeSlug(gift.purpose) } : {}),
    ...(gift.category ? { category: categorySlug(gift.category) } : {}),
  });
  const page = await gateway.createSubscriptionPage({
    giftId: gift.id,
    customerId,
    name: await giftLabel(gift),
    amountCents: gift.amountCents,
    language: gift.language,
    successUrl: `${site()}/donate/thank-you?monthly=1`,
    cancelUrl: `${site()}/donate?${back}`,
    expiresAt: new Date(gift.createdAt.getTime() + PAGE_LIFETIME_MS),
  });
  await db().recurringGift.update({
    where: { id: gift.id },
    data: { stripeCheckoutSessionId: page.id },
  });
  return { giftId: gift.id, url: page.url };
}

/** The donor's Stripe customer, made the first time they give monthly. */
async function customerFor(
  donorId: string,
  donor: SignedInDonor,
  gateway: RecurringGateway,
) {
  const found = await db().donor.findUniqueOrThrow({ where: { id: donorId } });
  if (found.stripeCustomerId) return found.stripeCustomerId;
  // Idempotent on the donor ID, so two requests get the same customer.
  const customerId = await gateway.createCustomer({
    donorId,
    email: found.email,
    name: donor.name,
  });
  await db().donor.updateMany({
    where: { id: donorId, stripeCustomerId: null },
    data: { stripeCustomerId: customerId },
  });
  return customerId;
}

/** Our status for a Stripe subscription. */
export function statusOf(state: SubscriptionState): RecurringStatus {
  switch (state.status) {
    case "active":
    case "trialing":
      return state.paused ? "PAUSED" : "ACTIVE";
    case "paused":
      return "PAUSED";
    case "past_due":
    case "unpaid":
      return "PAST_DUE";
    case "canceled":
    case "incomplete_expired":
      return "CANCELED";
    default:
      return "INCOMPLETE";
  }
}

/** The email a change of status or amount calls for, if any. */
function noticeFor(
  before: Pick<RecurringGift, "status" | "amountCents">,
  status: RecurringStatus,
  amountCents: number,
): RecurringNotice["kind"] | null {
  if (status === before.status) {
    return status !== "INCOMPLETE" &&
      status !== "CANCELED" &&
      amountCents !== before.amountCents
      ? "amount"
      : null;
  }
  if (status === "CANCELED") return "canceled";
  if (before.status === "INCOMPLETE" && status !== "INCOMPLETE") {
    return "started";
  }
  if (status === "PAUSED") return "paused";
  if (before.status === "PAUSED" && status === "ACTIVE") return "resumed";
  return null;
}

/**
 * Brings a gift in line with its Stripe subscription, under a row lock so
 * the webhook and the donor's own change cannot both send the same email.
 */
export async function applySubscription(tx: Tx, state: SubscriptionState) {
  const [row] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM "RecurringGift"
    WHERE "stripeSubscriptionId" = ${state.id}
       OR (id = ${state.giftId ?? ""} AND "stripeSubscriptionId" IS NULL)
    LIMIT 1
    FOR UPDATE`;
  if (!row) return null;
  const gift = await tx.recurringGift.findUniqueOrThrow({
    where: { id: row.id },
  });
  // A canceled gift stays canceled, even if an older event arrives late.
  if (gift.status === "CANCELED") return gift;

  const status = statusOf(state);
  const amountCents = state.amountCents || gift.amountCents;
  const notice = noticeFor(gift, status, amountCents);
  const updated = await tx.recurringGift.update({
    where: { id: gift.id },
    data: {
      stripeSubscriptionId: state.id,
      status,
      amountCents,
      nextPaymentAt: state.nextPaymentAt,
      ...(status === "CANCELED" ? { canceledAt: new Date() } : {}),
    },
  });
  if (notice)
    await enqueueRecurringNotice({ giftId: gift.id, kind: notice }, tx);
  return updated;
}

export type RecurringAction =
  | { action: "amount"; amountCents: number }
  | { action: "pause" }
  | { action: "resume" }
  | { action: "cancel" };

export const recurringActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("amount"), amountCents: z.int().positive() }),
  z.object({ action: z.literal("pause") }),
  z.object({ action: z.literal("resume") }),
  z.object({ action: z.literal("cancel") }),
]);

export class RecurringRejected extends Error {
  constructor(
    public readonly code: "NOT_FOUND" | "NOT_ALLOWED" | "AMOUNT_OUT_OF_RANGE",
  ) {
    super(code);
  }
}

/** One of this signed-in donor's monthly gifts that has started. */
async function ownRecurring(userId: string, giftId: string) {
  const gift = await db().recurringGift.findFirst({
    where: {
      id: giftId,
      donor: { userId },
      status: { not: "INCOMPLETE" },
      stripeSubscriptionId: { not: null },
    },
    include: { donor: true },
  });
  if (!gift) throw new RecurringRejected("NOT_FOUND");
  return gift as typeof gift & { stripeSubscriptionId: string };
}

/** Changes, pauses, resumes or cancels one of the donor's monthly gifts. */
export async function changeRecurring(
  userId: string,
  giftId: string,
  change: RecurringAction,
  gateway: RecurringGateway,
) {
  const gift = await ownRecurring(userId, giftId);
  if (gift.status === "CANCELED") throw new RecurringRejected("NOT_ALLOWED");
  const id = gift.stripeSubscriptionId;

  let state: SubscriptionState;
  switch (change.action) {
    case "amount":
      try {
        await checkAmount(change.amountCents);
      } catch {
        throw new RecurringRejected("AMOUNT_OUT_OF_RANGE");
      }
      if (change.amountCents === gift.amountCents) return gift;
      state = await gateway.changeAmount(id, change.amountCents);
      break;
    case "pause":
      if (gift.status === "PAUSED") return gift;
      state = await gateway.setPaused(id, true);
      break;
    case "resume":
      if (gift.status !== "PAUSED") return gift;
      state = await gateway.setPaused(id, false);
      break;
    case "cancel":
      state = await gateway.cancel(id);
      break;
  }
  return db().$transaction((tx) => applySubscription(tx, state));
}

/** A Stripe page where the donor replaces the card their gifts use. */
export async function cardUpdateUrl(
  userId: string,
  giftId: string,
  gateway: RecurringGateway,
) {
  const gift = await ownRecurring(userId, giftId);
  if (gift.status === "CANCELED" || !gift.donor.stripeCustomerId) {
    throw new RecurringRejected("NOT_ALLOWED");
  }
  return gateway.cardUpdateUrl({
    customerId: gift.donor.stripeCustomerId,
    returnUrl: `${site()}/my-donations`,
    language: gift.language,
  });
}

export type MonthlyGift = Pick<
  RecurringGift,
  "id" | "amountCents" | "category" | "status" | "nextPaymentAt" | "createdAt"
>;

/** The donor's monthly gifts that have started, live ones first. */
export async function monthlyGiftsOf(userId: string): Promise<MonthlyGift[]> {
  const rows = await db().recurringGift.findMany({
    where: { donor: { userId }, status: { not: "INCOMPLETE" } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      amountCents: true,
      category: true,
      status: true,
      nextPaymentAt: true,
      createdAt: true,
    },
    take: 50,
  });
  const live = (gift: MonthlyGift) => (gift.status === "CANCELED" ? 1 : 0);
  return rows.sort((a, b) => live(a) - live(b));
}

/** How long before a payment the reminder goes out. */
export const REMINDER_DAYS = 3;
/** Too close to the payment to be worth an email. */
const REMINDER_LATEST_MS = 12 * 60 * 60 * 1000;

/**
 * Queues a reminder for each active gift charged within the next few days
 * that has not had one for that payment yet.
 */
export async function queueReminders(now = new Date()) {
  const gifts = await db().recurringGift.findMany({
    where: {
      status: "ACTIVE",
      nextPaymentAt: {
        gt: new Date(now.getTime() + REMINDER_LATEST_MS),
        lte: new Date(now.getTime() + REMINDER_DAYS * 86_400_000),
      },
    },
    select: { id: true, nextPaymentAt: true, reminderSentFor: true },
    take: 1000,
  });
  let queued = 0;
  for (const gift of gifts) {
    if (gift.reminderSentFor?.getTime() === gift.nextPaymentAt?.getTime()) {
      continue;
    }
    await db().$transaction(async (tx) => {
      const { count } = await tx.recurringGift.updateMany({
        where: {
          id: gift.id,
          nextPaymentAt: gift.nextPaymentAt,
          OR: [
            { reminderSentFor: null },
            { reminderSentFor: { not: gift.nextPaymentAt! } },
          ],
        },
        data: { reminderSentFor: gift.nextPaymentAt },
      });
      if (count) {
        await enqueueRecurringNotice({ giftId: gift.id, kind: "upcoming" }, tx);
        queued++;
      }
    });
  }
  return queued;
}
