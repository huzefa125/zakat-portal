import "dotenv/config";
import { requireSafeSettings } from "@/lib/production-check";
import {
  enqueueReceipt,
  enqueueStripeFee,
  queue,
  QUEUES,
  type RecurringNotice,
} from "@/lib/queue";
import {
  closeReceiptBrowser,
  expirePendingDonations,
  pruneProcessedEvents,
  queueReminders,
  sendReceipt,
  sendReceiptCopy,
  sendRecurringNotice,
  FeeNotSettled,
  nightlyReconcile,
  recordStripeFee,
  stripeFeeLookup,
  stripeGateway,
  unrecordedFeeIds,
  unsentReceiptIds,
} from "@/modules/donations";
import { pruneLoginEvents } from "@/modules/admin/login-events";
import { checkDocument } from "@/modules/orgs/document-check";

/** Receipts printed and mailed at the same time. */
const RECEIPT_CONCURRENCY = Number(process.env.RECEIPT_CONCURRENCY) || 4;

async function main() {
  requireSafeSettings();
  const boss = await queue({ worker: true });

  await boss.work<{ donationId: string }>(
    QUEUES.sendReceipt,
    { localConcurrency: RECEIPT_CONCURRENCY },
    async (jobs) => {
      for (const job of jobs) {
        const result = await sendReceipt(job.data.donationId);
        console.log(`receipt ${job.data.donationId}: ${result}`);
      }
    },
  );

  await boss.work<{ donationId: string }>(
    QUEUES.sendReceiptCopy,
    async (jobs) => {
      for (const job of jobs) {
        const result = await sendReceiptCopy(job.data.donationId);
        console.log(`receipt copy ${job.data.donationId}: ${result}`);
      }
    },
  );

  await boss.work<{ donationId: string }>(
    QUEUES.recordStripeFee,
    async (jobs) => {
      for (const job of jobs) {
        try {
          const result = await recordStripeFee(
            job.data.donationId,
            stripeFeeLookup,
          );
          console.log(`stripe fee ${job.data.donationId}: ${result}`);
        } catch (error) {
          // Not settled yet is expected for a few minutes: retry quietly.
          if (!(error instanceof FeeNotSettled)) console.error(error);
          throw error;
        }
      }
    },
  );

  await boss.work<RecurringNotice>(QUEUES.sendRecurringNotice, async (jobs) => {
    for (const job of jobs) {
      const result = await sendRecurringNotice(job.data);
      console.log(`monthly ${job.data.kind} ${job.data.giftId}: ${result}`);
    }
  });

  // Emails donors a few days before each monthly payment.
  await boss.work(QUEUES.remindRecurring, async () => {
    const queued = await queueReminders();
    if (queued) console.log(`queued ${queued} monthly gift reminders`);
  });

  // Safety net: re-queues paid gifts still on the estimated fee.
  await boss.work(QUEUES.sweepStripeFees, async () => {
    for (const id of await unrecordedFeeIds()) await enqueueStripeFee(id);
  });

  await boss.work(QUEUES.expirePending, async () => {
    const expired = await expirePendingDonations(stripeGateway);
    if (expired) console.log(`expired ${expired} abandoned checkouts`);
  });

  // Safety net: re-queues any paid donation whose receipt never went out.
  await boss.work(QUEUES.sweepReceipts, async () => {
    for (const id of await unsentReceiptIds()) await enqueueReceipt(id);
  });

  await boss.work(QUEUES.pruneEvents, async () => {
    const pruned = await pruneProcessedEvents();
    if (pruned) console.log(`pruned ${pruned} old Stripe event IDs`);
  });

  await boss.work<{ documentId: string }>(
    QUEUES.checkOrgDocument,
    async (jobs) => {
      for (const job of jobs) {
        const result = await checkDocument(job.data.documentId);
        console.log(`document check ${job.data.documentId}: ${result}`);
      }
    },
  );

  // Sign-in attempts are kept 90 days.
  await boss.work(QUEUES.pruneLogins, async () => {
    const pruned = await pruneLoginEvents();
    if (pruned) console.log(`pruned ${pruned} old sign-in attempts`);
  });

  // Two hours after midnight UTC, so late webhooks for yesterday are in.
  await boss.work(QUEUES.reconcileStripe, async () => {
    console.log(`reconcile ${await nightlyReconcile()}`);
  });

  await boss.schedule(QUEUES.expirePending, "*/10 * * * *");
  await boss.schedule(QUEUES.sweepReceipts, "5-55/10 * * * *");
  await boss.schedule(QUEUES.sweepStripeFees, "7-57/10 * * * *");
  await boss.schedule(QUEUES.remindRecurring, "20 * * * *");
  await boss.schedule(QUEUES.pruneEvents, "30 3 * * *");
  await boss.schedule(QUEUES.pruneLogins, "45 3 * * *");
  await boss.schedule(QUEUES.reconcileStripe, "15 2 * * *");
  console.log("worker ready");

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      boss
        .stop()
        .then(closeReceiptBrowser)
        .finally(() => process.exit(0));
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
