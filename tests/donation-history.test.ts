import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { DonationStatus } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { queue } from "@/lib/queue";
import {
  annualStatement,
  giftsInYear,
  giftsOf,
  giftYears,
  ownGift,
  sendReceiptCopy,
  totalOf,
} from "@/modules/donations";
import { yearOf } from "@/modules/donations/history";
import type { renderReceiptPdf } from "@/modules/donations/receipt-pdf";

async function member(id: string) {
  const user = await db().user.create({
    data: { id, name: `Member ${id}`, email: `${id}@example.com` },
  });
  const donor = await db().donor.create({
    data: {
      email: user.email,
      name: user.name,
      userId: user.id,
      emailVerifiedAt: new Date(),
    },
  });
  return { user, donor };
}

function gift(
  donorId: string,
  paidAt: string,
  over: {
    status?: DonationStatus;
    isGuest?: boolean;
    amountCents?: number;
    feeCoveredCents?: number;
  } = {},
) {
  return db().donation.create({
    data: {
      donorId,
      donorName: "Giver",
      checkoutId: randomUUID(),
      amountCents: over.amountCents ?? 10_000,
      feeCoveredCents: over.feeCoveredCents ?? 0,
      status: over.status ?? "PAID",
      isGuest: over.isGuest ?? false,
      language: "en",
      paidAt: new Date(paidAt),
    },
  });
}

beforeEach(async () => {
  await db().donation.deleteMany();
  await db().donor.deleteMany();
  await db().user.deleteMany();
});

afterAll(async () => {
  await (await queue()).stop();
  await db().$disconnect();
});

describe("years", () => {
  it("counts the year in New York time, not UTC", () => {
    // 1 January 2027 at 02:00 UTC is still 31 December 2026 in New York.
    expect(yearOf(new Date("2027-01-01T02:00:00Z"), "gregorian")).toBe(2026);
  });

  it("finds the Hijri year", () => {
    // 1 Ramadan 1447 is 18 February 2026 in the Umm al-Qura calendar.
    expect(yearOf(new Date("2026-02-20T17:00:00Z"), "hijri")).toBe(1447);
    expect(yearOf(new Date("2026-12-18T17:00:00Z"), "hijri")).toBe(1448);
  });
});

describe("gifts of an account", () => {
  it("lists only this account's paid gifts made while signed in", async () => {
    const { user, donor } = await member("u1");
    const other = await member("u2");
    await gift(donor.id, "2026-03-01T12:00:00Z", { feeCoveredCents: 330 });
    await gift(donor.id, "2026-04-01T12:00:00Z", { isGuest: true });
    await gift(donor.id, "2026-05-01T12:00:00Z", { status: "PENDING" });
    await gift(donor.id, "2026-06-01T12:00:00Z", { status: "REFUNDED" });
    await gift(other.donor.id, "2026-07-01T12:00:00Z");

    const gifts = await giftsOf(user.id);
    expect(gifts).toHaveLength(1);
    expect(gifts[0].totalCents).toBe(10_330);
  });

  it("groups gifts by year and totals them", async () => {
    const { user, donor } = await member("u1");
    await gift(donor.id, "2025-06-01T12:00:00Z", { amountCents: 5_000 });
    await gift(donor.id, "2026-02-01T12:00:00Z", { amountCents: 7_000 });
    await gift(donor.id, "2026-11-01T12:00:00Z", { amountCents: 8_000 });

    const gifts = await giftsOf(user.id);
    expect(giftYears(gifts, "gregorian")).toEqual([2026, 2025]);
    expect(totalOf(giftsInYear(gifts, "gregorian", 2026))).toBe(15_000);
    // 1 February 2026 is in 1447 AH; 1 November 2026 is in 1448 AH.
    expect(giftYears(gifts, "hijri")).toEqual([1448, 1447, 1446]);
    expect(totalOf(giftsInYear(gifts, "hijri", 1447))).toBe(7_000);
  });

  it("does not hand one account's receipt to another", async () => {
    const { donor } = await member("u1");
    await member("u2");
    const paid = await gift(donor.id, "2026-03-01T12:00:00Z");
    const guest = await gift(donor.id, "2026-03-02T12:00:00Z", {
      isGuest: true,
    });
    expect(await ownGift("u1", paid.id)).not.toBeNull();
    expect(await ownGift("u2", paid.id)).toBeNull();
    expect(await ownGift("u1", guest.id)).toBeNull();
  });
});

describe("receipt copies and statements", () => {
  const render = vi.fn<typeof renderReceiptPdf>(async () =>
    Buffer.from("%PDF"),
  );

  it("emails a copy without touching the first receipt's record", async () => {
    const { donor } = await member("u1");
    const paid = await gift(donor.id, "2026-03-01T12:00:00Z");
    const deliver = vi.fn(async () => {});

    expect(await sendReceiptCopy(paid.id, deliver, render)).toBe("sent");
    expect(await sendReceiptCopy(paid.id, deliver, render)).toBe("sent");
    expect(deliver).toHaveBeenCalledTimes(2);
    expect(deliver).toHaveBeenCalledWith(
      expect.objectContaining({ to: "u1@example.com" }),
    );
    const after = await db().donation.findUniqueOrThrow({
      where: { id: paid.id },
    });
    expect(after.receiptSentAt).toBeNull();
  });

  it("skips a copy for a gift that is not paid", async () => {
    const { donor } = await member("u1");
    const pending = await gift(donor.id, "2026-03-01T12:00:00Z", {
      status: "PENDING",
    });
    const deliver = vi.fn(async () => {});
    expect(await sendReceiptCopy(pending.id, deliver, render)).toBe("skipped");
    expect(deliver).not.toHaveBeenCalled();
  });

  it("lists the year's gifts, oldest first, in the statement", async () => {
    const { user, donor } = await member("u1");
    const first = await gift(donor.id, "2026-02-01T12:00:00Z");
    const second = await gift(donor.id, "2026-09-01T12:00:00Z", {
      feeCoveredCents: 500,
    });
    await gift(donor.id, "2025-09-01T12:00:00Z");

    const { filename } = await annualStatement(
      user,
      "gregorian",
      2026,
      "en",
      render,
    );
    expect(filename).toBe("giving-statement-2026.pdf");
    const content = render.mock.calls.at(-1)![1];
    expect(content.title).toBe("Giving statement for 2026");
    expect(content.rows).toContainEqual(["Total paid", "$205.00"]);
    expect(content.table?.rows.map((row) => row[1])).toEqual([
      first.id,
      second.id,
    ]);
  });
});
