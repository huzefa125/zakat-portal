import { fromPrisma, PgBoss } from "pg-boss";
import type { Prisma } from "@/generated/prisma/client";

export const QUEUES = {
  sendReceipt: "send-receipt",
  /** Another copy of a receipt, asked for from My Donations. */
  sendReceiptCopy: "send-receipt-copy",
  /** Replaces a paid gift's estimated card fee with Stripe's actual fee. */
  recordStripeFee: "record-stripe-fee",
  sweepStripeFees: "sweep-stripe-fees",
  expirePending: "expire-pending",
  sweepReceipts: "sweep-receipts",
  pruneEvents: "prune-events",
  pruneLogins: "prune-logins",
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
  await boss.createQueue(QUEUES.expirePending);
  await boss.createQueue(QUEUES.sweepReceipts);
  await boss.createQueue(QUEUES.pruneEvents);
  await boss.createQueue(QUEUES.pruneLogins);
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
