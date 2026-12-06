import "dotenv/config";
import { queue, QUEUES, enqueueReceipt } from "@/lib/queue";
import {
  expirePendingDonations,
  sendReceipt,
  stripeGateway,
  unsentReceiptIds,
} from "@/modules/donations";

async function main() {
  const boss = await queue({ worker: true });

  await boss.work<{ donationId: string }>(QUEUES.sendReceipt, async (jobs) => {
    for (const job of jobs) {
      const result = await sendReceipt(job.data.donationId);
      console.log(`receipt ${job.data.donationId}: ${result}`);
    }
  });

  await boss.work(QUEUES.expirePending, async () => {
    const expired = await expirePendingDonations(stripeGateway);
    if (expired) console.log(`expired ${expired} abandoned checkouts`);
  });

  // Safety net: re-queues any paid donation whose receipt never went out.
  await boss.work(QUEUES.sweepReceipts, async () => {
    for (const id of await unsentReceiptIds()) await enqueueReceipt(id);
  });

  await boss.schedule(QUEUES.expirePending, "*/10 * * * *");
  await boss.schedule(QUEUES.sweepReceipts, "5-55/10 * * * *");
  console.log("worker ready");

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      boss.stop().finally(() => process.exit(0));
    });
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
