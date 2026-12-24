import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import type { AdminUser, Permission } from "@/modules/admin";
import {
  approveFinal,
  approveFirst,
  cancelPayout,
  fundBalances,
  recordTransfer,
  rejectPayout,
  requestPayout,
} from "@/modules/payouts";

// Who is signed in, set by each test. Permissions are enforced as for real.
let admin: AdminUser;
let member: {
  id: string;
  name: string;
  email: string;
  organizationId: string;
  role: "OWNER" | "MEMBER";
};
vi.mock("@/modules/admin/access", async (original) => {
  const real = await original<typeof import("@/modules/admin/access")>();
  return {
    ...real,
    requireAdmin: async (need?: Permission) => {
      if (need && !real.can(admin, need)) throw new Error("NO_ACCESS");
      return admin;
    },
  };
});
vi.mock("@/modules/orgs/access", () => ({
  requireOrgMember: async (roles: string[] = ["OWNER", "MEMBER"]) => {
    if (!roles.includes(member.role)) throw new Error("NO_ACCESS");
    return member;
  },
}));
const mails: string[] = [];
vi.mock("@/lib/mail", () => ({
  sendMail: async (m: { subject: string }) => void mails.push(m.subject),
}));
const deleted: string[] = [];
vi.mock("@/lib/cloudinary", async (original) => ({
  ...(await original<typeof import("@/lib/cloudinary")>()),
  uploadPrivate: async (_: File, folder: string) => `${folder}/${randomUUID()}`,
  deletePrivate: async (id: string) => void deleted.push(id),
  privateDownloadUrl: (id: string) => `https://files.test/${id}`,
}));

const pdf = () =>
  new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "receipt.pdf");

function adminWith(...permissions: Permission[]): AdminUser {
  const id = randomUUID();
  return {
    id,
    name: `Admin ${id.slice(0, 4)}`,
    email: `${id}@example.test`,
    superAdmin: false,
    roleName: "Test",
    permissions,
    sessionId: "s",
    twoFactorEnabled: true,
  };
}
const accountant = () => adminWith("payouts.view", "payouts.approve");
const director = () => adminWith("payouts.view", "payouts.final");

let orgId: string;
let campaignId: string;
let donorId: string;

async function gift(over: Partial<Prisma.DonationUncheckedCreateInput> = {}) {
  return db().donation.create({
    data: {
      donorId,
      campaignId,
      donorName: "Giver",
      checkoutId: randomUUID(),
      amountCents: 100_000,
      isGuest: true,
      language: "en",
      status: "PAID",
      paidAt: new Date(),
      purpose: "ZAKAT",
      ...over,
    },
  });
}

const available = async (fund: string) =>
  (await fundBalances(orgId)).find((b) => b.fund === fund)!.availableCents;

async function newRequest(amount = "300", fund = "ZAKAT") {
  expect(
    await requestPayout({ fund, amount, purpose: "Food for students" }),
  ).toBeNull();
  return db().payout.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
}

beforeEach(async () => {
  mails.length = 0;
  await db().payout.deleteMany();
  await db().donation.deleteMany();
  await db().campaign.deleteMany();
  await db().organization.deleteMany();
  await db().donor.deleteMany();
  const org = await db().organization.create({
    data: {
      name: "Madrasa Test",
      country: "IN",
      email: "madrasa@example.test",
      status: "APPROVED",
      bankAccountName: "Madrasa Test Trust",
      bankName: "Test Bank",
      bankAccountEnc: "sealed",
      bankAccountLast4: "4321",
    },
  });
  orgId = org.id;
  campaignId = (
    await db().campaign.create({
      data: {
        slug: `c-${randomUUID()}`,
        title: { en: "Feed students" },
        description: { en: "Meals" },
        organizationId: orgId,
      },
    })
  ).id;
  donorId = (
    await db().donor.create({
      data: { email: "giver@example.test", name: "Giver" },
    })
  ).id;
  member = {
    id: randomUUID(),
    name: "Owner",
    email: "owner@example.test",
    organizationId: orgId,
    role: "OWNER",
  };
});

afterAll(async () => {
  await db().$disconnect();
});

describe("balances", () => {
  it("counts each fund apart, after fees and refunds, old gifts as Sadaqah", async () => {
    await gift({ stripeFeeCents: 3_000, platformFeeCents: 1_000 }); // Zakat 960
    await gift({ purpose: "SADAQAH", amountCents: 20_000 });
    await gift({ purpose: null, amountCents: 5_000 }); // before the split
    await gift({ refundedCents: 100_000, status: "REFUNDED" }); // all back
    await gift({ status: "DISPUTED" }); // held until settled
    await gift({ status: "PENDING", paidAt: null });

    const byFund = Object.fromEntries(
      (await fundBalances(orgId)).map((b) => [b.fund, b.raisedCents]),
    );
    expect(byFund).toMatchObject({ ZAKAT: 96_000, SADAQAH: 25_000, FITR: 0 });
  });
});

describe("requests", () => {
  it("allows up to the available amount of that fund only", async () => {
    await gift({ amountCents: 50_000 });
    await gift({ purpose: "SADAQAH", amountCents: 10_000 });
    expect(
      await requestPayout({
        fund: "ZAKAT",
        amount: "500.01",
        purpose: "Food for students",
      }),
    ).toContain("up to $500.00");
    // Sadaqah money cannot be used for a Zakat request, or the other way.
    expect(
      await requestPayout({
        fund: "SADAQAH",
        amount: "200",
        purpose: "Rent for the school",
      }),
    ).toContain("up to $100.00");

    await newRequest("500");
    expect(await available("ZAKAT")).toBe(0);
    expect(await available("SADAQAH")).toBe(10_000);
  });

  it("holds under parallel requests", async () => {
    await gift({ amountCents: 50_000 });
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        requestPayout({
          fund: "ZAKAT",
          amount: "200",
          purpose: "Food for students",
        }),
      ),
    );
    expect(results.filter((r) => r === null)).toHaveLength(2);
    expect(await available("ZAKAT")).toBe(10_000);
  });

  it("needs an approved organization, a bank account and an owner", async () => {
    await gift();
    await db().organization.update({
      where: { id: orgId },
      data: { bankAccountEnc: "" },
    });
    expect(
      await requestPayout({
        fund: "ZAKAT",
        amount: "10",
        purpose: "Food for students",
      }),
    ).toContain("bank account");

    await db().organization.update({
      where: { id: orgId },
      data: { bankAccountEnc: "sealed", status: "SUSPENDED" },
    });
    expect(
      await requestPayout({
        fund: "ZAKAT",
        amount: "10",
        purpose: "Food for students",
      }),
    ).toContain("approved");

    member.role = "MEMBER";
    await expect(
      requestPayout({
        fund: "ZAKAT",
        amount: "10",
        purpose: "Food for students",
      }),
    ).rejects.toThrow("NO_ACCESS");
  });

  it("can be canceled only before the first approval", async () => {
    await gift();
    const a = await newRequest();
    expect(await cancelPayout(a.id)).toBeNull();
    expect(await available("ZAKAT")).toBe(100_000);

    const b = await newRequest();
    admin = accountant();
    await approveFirst(b.id);
    expect(await cancelPayout(b.id)).toContain("no longer");
  });
});

describe("two approvals", () => {
  it("goes request, first, final, paid, with proof saved", async () => {
    await gift();
    const payout = await newRequest("300");

    admin = director();
    // Final approval needs the first one before it.
    expect(await approveFinal(payout.id)).toContain("changed");
    await expect(approveFirst(payout.id)).rejects.toThrow("NO_ACCESS");

    const first = accountant();
    admin = first;
    expect(await approveFirst(payout.id)).toBeNull();
    // The transfer waits for the final approval.
    expect(
      await recordTransfer(
        payout.id,
        { reference: "UTR123", sentAmount: "", sentCurrency: "" },
        pdf(),
      ),
    ).toContain("changed");

    admin = director();
    expect(await approveFinal(payout.id)).toBeNull();

    admin = first;
    expect(
      await recordTransfer(
        payout.id,
        { reference: "UTR123", sentAmount: "25,050.5", sentCurrency: "inr" },
        pdf(),
      ),
    ).toBeNull();

    const paid = await db().payout.findUniqueOrThrow({
      where: { id: payout.id },
    });
    expect(paid).toMatchObject({
      status: "PAID",
      transferReference: "UTR123",
      sentMinor: 2_505_050,
      sentCurrency: "INR",
      firstApprovedById: first.id,
    });
    expect(paid.proofFileId).toMatch(/^payout-proofs\//);
    expect(paid.finalApprovedById).not.toBe(first.id);
    expect(mails).toContain("The Hope Good: Payout sent");
    // Paid money stays out of the balance.
    expect(await available("ZAKAT")).toBe(70_000);
  });

  it("never lets one person give both approvals", async () => {
    await gift();
    const payout = await newRequest();
    const both = adminWith("payouts.view", "payouts.approve", "payouts.final");
    admin = both;
    expect(await approveFirst(payout.id)).toBeNull();
    expect(await approveFinal(payout.id)).toContain("someone else");
    const row = await db().payout.findUniqueOrThrow({
      where: { id: payout.id },
    });
    expect(row.status).toBe("FIRST_APPROVED");
  });

  it("refuses a super admin approving a payout for their own organization", async () => {
    await gift();
    const payout = await newRequest();
    admin = { ...accountant(), superAdmin: true };
    await db().user.create({
      data: { id: admin.id, name: admin.name, email: admin.email },
    });
    await db().orgMember.create({
      data: { organizationId: orgId, userId: admin.id },
    });
    expect(await approveFirst(payout.id)).toContain("another admin");
    await db().orgMember.deleteMany({ where: { userId: admin.id } });
    await db().user.delete({ where: { id: admin.id } });
  });
});

describe("rejecting", () => {
  it("needs a reason and frees the money", async () => {
    await gift();
    const payout = await newRequest("400");
    admin = accountant();
    expect(await rejectPayout(payout.id, " ")).toContain("reason");
    expect(await rejectPayout(payout.id, "Send a budget first")).toBeNull();
    expect(await available("ZAKAT")).toBe(100_000);
    const row = await db().payout.findUniqueOrThrow({
      where: { id: payout.id },
    });
    expect(row).toMatchObject({
      status: "REJECTED",
      rejectReason: "Send a budget first",
    });
  });

  it("after the first approval, only a final approver can reject", async () => {
    await gift();
    const payout = await newRequest();
    admin = accountant();
    await approveFirst(payout.id);
    expect(await rejectPayout(payout.id, "No")).toContain("cannot reject");
    admin = director();
    expect(await rejectPayout(payout.id, "Wrong account")).toBeNull();
  });
});

describe("recording the transfer", () => {
  it("needs a reference, a real receipt file and both currency fields", async () => {
    await gift();
    const payout = await newRequest();
    admin = accountant();
    await approveFirst(payout.id);
    admin = director();
    await approveFinal(payout.id);
    admin = accountant();

    const record = (over: object, file = pdf()) =>
      recordTransfer(
        payout.id,
        { reference: "UTR9", sentAmount: "", sentCurrency: "", ...over },
        file,
      );
    expect(await record({ reference: "" })).toContain("reference");
    expect(await record({ sentAmount: "100" })).toContain("both");
    expect(await record({ sentCurrency: "RUPEES" })).toContain("3-letter");
    expect(await record({}, new File(["hello"], "x.pdf"))).toContain("PDF");
    expect(await record({})).toBeNull();
  });
});
