import { fromPrisma, PgBoss } from "pg-boss";
import type { Prisma } from "@/generated/prisma/client";

export const QUEUES = {
  sendReceipt: "send-receipt",
  /** Another copy of a receipt, asked for from My Donations. */
  sendReceiptCopy: "send-receipt-copy",
  /** Replaces a paid gift's estimated card fee with Stripe's actual fee. */
  recordStripeFee: "record-stripe-fee",
  sweepStripeFees: "sweep-stripe-fees",
  /** Emails about a monthly gift: started, changed, failed, reminder. */
  sendRecurringNotice: "send-recurring-notice",
  /** Queues reminders a few days before each monthly payment. */
  remindRecurring: "remind-recurring",
  expirePending: "expire-pending",
  sweepReceipts: "sweep-receipts",
  pruneEvents: "prune-events",
  pruneLogins: "prune-logins",
  /** Compares yesterday's Stripe payments with our records. */
  reconcileStripe: "reconcile-stripe",
  /** Reads an uploaded organization document with AI. */
  checkOrgDocument: "check-org-document",
} as const;

const globalForBoss = globalThis as unknown as { boss?: Promise<PgBoss> };

async function start(options: { worker: boolean }) {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  // Only the worker runs maintenance and schedules.
  const boss = new PgBoss({
    connectionString,
    // Web processes only queue jobs, so they need very few connections.
    max: options.worker ? 5 : 2,
    supervise: options.worker,
    schedule: options.worker,
  });
  boss.on("error", (error) => console.error("pg-boss", error));
  await boss.start();
  await boss.createQueue(QUEUES.sendReceipt, {
    retryLimit: 8,
    retryDelay: 60,
    retryBackoff: true,
  });
  await boss.createQueue(QUEUES.sendReceiptCopy, {
    retryLimit: 3,
    retryDelay: 60,
    retryBackoff: true,
  });
  // Stripe can take a little while to settle a fee: retry for about a day.
  await boss.createQueue(QUEUES.recordStripeFee, {
    retryLimit: 10,
    retryDelay: 60,
    retryBackoff: true,
  });
  await boss.createQueue(QUEUES.sweepStripeFees);
  await boss.createQueue(QUEUES.sendRecurringNotice, {
    retryLimit: 5,
    retryDelay: 60,
    retryBackoff: true,
  });
  await boss.createQueue(QUEUES.remindRecurring);
  await boss.createQueue(QUEUES.expirePending);
  await boss.createQueue(QUEUES.sweepReceipts);
  await boss.createQueue(QUEUES.pruneEvents);
  await boss.createQueue(QUEUES.pruneLogins);
  // A missed night is retried a few times over the next hours.
  await boss.createQueue(QUEUES.reconcileStripe, {
    retryLimit: 3,
    retryDelay: 600,
    retryBackoff: true,
  });
  await boss.createQueue(QUEUES.checkOrgDocument, {
    retryLimit: 3,
    retryDelay: 60,
    retryBackoff: true,
  });
  return boss;
}

export function queue(options = { worker: false }) {
  return (globalForBoss.boss ??= start(options).catch((error) => {
    globalForBoss.boss = undefined;
    throw error;
  }));
}

/**
 * Queues a receipt. Pass the transaction to make the job appear only if the
 * surrounding change commits. Job data holds IDs only.
 */
export async function enqueueReceipt(
  donationId: string,
  tx?: Prisma.TransactionClient,
) {
  const boss = await queue();
  await boss.send(
    QUEUES.sendReceipt,
    { donationId },
    tx ? { db: fromPrisma(tx) } : {},
  );
}

/** Queues another emailed copy of a paid donation's receipt. */
export async function enqueueReceiptCopy(donationId: string) {
  const boss = await queue();
  await boss.send(QUEUES.sendReceiptCopy, { donationId });
}

/** Queues the lookup of a paid donation's actual Stripe fee. */
export async function enqueueStripeFee(
  donationId: string,
  tx?: Prisma.TransactionClient,
) {
  const boss = await queue();
  await boss.send(
    QUEUES.recordStripeFee,
    { donationId },
    tx ? { db: fromPrisma(tx) } : {},
  );
}

export type RecurringNotice = {
  giftId: string;
  kind:
    | "started"
    | "amount"
    | "paused"
    | "resumed"
    | "canceled"
    | "failed"
    | "upcoming";
};

/** Queues an email about a monthly gift. Pass the transaction, as above. */
export async function enqueueRecurringNotice(
  notice: RecurringNotice,
  tx?: Prisma.TransactionClient,
) {
  const boss = await queue();
  await boss.send(
    QUEUES.sendRecurringNotice,
    notice,
    tx ? { db: fromPrisma(tx) } : {},
  );
}

/** Queues the AI reading of an organization document. Pass the transaction, as above. */
export async function enqueueDocumentCheck(
  documentId: string,
  tx?: Prisma.TransactionClient,
) {
  const boss = await queue();
  await boss.send(
    QUEUES.checkOrgDocument,
    { documentId },
    tx ? { db: fromPrisma(tx) } : {},
  );
}
