import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { campaignTotals } from "@/modules/campaigns";

afterAll(() => db().$disconnect());

describe("campaign totals", () => {
  it("counts paid gifts, less refunds, without covered fees", async () => {
    const campaign = await db().campaign.create({
      data: { slug: randomUUID(), title: {}, description: {} },
    });
    const donor = await db().donor.create({
      data: { email: `${randomUUID()}@example.com`, name: "A", language: "en" },
    });
    const gift = (
      status: "PAID" | "PENDING" | "REFUNDED",
      amountCents: number,
      refundedCents = 0,
    ) => ({
      donorId: donor.id,
      donorName: "A",
      campaignId: campaign.id,
      checkoutId: randomUUID(),
      amountCents,
      feeCoveredCents: 100,
      refundedCents,
      status,
      isGuest: true,
      language: "en" as const,
    });
    await db().donation.createMany({
      data: [
        gift("PAID", 5000),
        gift("PAID", 3000, 1000),
        gift("PENDING", 9000),
        gift("REFUNDED", 7000, 7000),
      ],
    });

    const totals = await campaignTotals([campaign.id]);
    expect(totals.get(campaign.id)).toEqual({ raisedCents: 7000, gifts: 2 });

    await db().donation.deleteMany({ where: { campaignId: campaign.id } });
    await db().campaign.delete({ where: { id: campaign.id } });
    await db().donor.delete({ where: { id: donor.id } });
  });
});
