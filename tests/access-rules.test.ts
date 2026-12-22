import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import {
  listLogins,
  listUsers,
  parseLoginFilters,
  parseUserFilters,
  revokeAllUserSessions,
  revokeUserSession,
  saveCampaign,
  setCampaignActive,
  userDetail,
  type AdminUser,
} from "@/modules/admin";
import { CODE_NEEDED } from "@/modules/admin/login-events";
import {
  addDocument,
  addPerson,
  MAX_DOCUMENTS,
  MAX_PEOPLE,
  removeDocument,
  startOrganization,
  submitApplication,
} from "@/modules/orgs/applications";
import {
  saveOrgCampaign,
  uploadOrgCampaignPhoto,
  type OrgCampaignInput,
} from "@/modules/orgs/campaigns";
import { approveCampaign, approveOrganization } from "@/modules/orgs/review";

// Who is signed in, set by each test.
let admin: AdminUser;
let member: { id: string; email: string; organizationId: string | null };
vi.mock("@/modules/admin/access", async (original) => ({
  ...(await original<typeof import("@/modules/admin/access")>()),
  requireAdmin: async () => admin,
}));
vi.mock("@/modules/orgs/access", () => ({
  requireOrgUser: async () => member,
  requireOrgMember: async () => ({ ...member, role: "OWNER" }),
}));
vi.mock("@/modules/orgs/notify", () => ({
  notifyOrg: async () => {},
  notifyAdmins: async () => {},
}));

/** Runs while a file is "uploading", to change things at that moment. */
let duringUpload = async () => {};
const deleted: string[] = [];
vi.mock("@/lib/cloudinary", async (original) => ({
  ...(await original<typeof import("@/lib/cloudinary")>()),
  uploadPrivate: async (_: File, folder: string) => {
    await duringUpload();
    return `${folder}/${randomUUID()}`;
  },
  deletePrivate: async (id: string) => void deleted.push(id),
  uploadPublicImage: async () => ({ url: "https://example.test/p.jpg" }),
}));

const pdf = () => new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "a.pdf");

async function user(data: { isSuperAdmin?: boolean; roleId?: string } = {}) {
  const id = randomUUID();
  return db().user.create({
    data: { id, name: "Test", email: `${id}@example.test`, ...data },
  });
}
const as = (
  u: { id: string; email: string },
  permissions: AdminUser["permissions"] | "super",
): AdminUser => ({
  id: u.id,
  email: u.email,
  name: "Admin",
  superAdmin: permissions === "super",
  roleName: "Test",
  permissions: permissions === "super" ? [] : permissions,
  sessionId: "none",
  twoFactorEnabled: true,
});

async function organization(status: "DRAFT" | "SUBMITTED" | "APPROVED") {
  const owner = await user();
  const org = await db().organization.create({
    data: {
      name: "Test Relief",
      country: "US",
      email: owner.email,
      status,
      members: { create: { userId: owner.id, role: "OWNER" } },
    },
  });
  member = { id: owner.id, email: owner.email, organizationId: org.id };
  return { org, owner };
}

async function request(title = "Winter food parcels") {
  const type = await db().campaignType.create({
    data: { slug: `t-${randomUUID()}`, name: { en: "Type" } },
  });
  const input: OrgCampaignInput = {
    title,
    story: "Food parcels for families who need them this winter.",
    goal: "5000",
    category: "FUQARA",
    typeId: type.id,
  };
  const saved = await saveOrgCampaign(null, input);
  if (!saved.ok) throw new Error("not saved");
  const read = () =>
    db().campaign.findUniqueOrThrow({ where: { id: saved.id } });
  return { id: saved.id, input, read };
}

const gift = async (campaignId: string | null, status: "PENDING" | "PAID") => {
  const donor = await db().donor.create({
    data: { email: `${randomUUID()}@example.test`, name: "Donor" },
  });
  await db().donation.create({
    data: {
      donorId: donor.id,
      campaignId,
      donorName: "Donor",
      checkoutId: randomUUID(),
      amountCents: 5000,
      isGuest: true,
      language: "en",
      status,
    },
  });
  return donor;
};

beforeEach(async () => {
  duringUpload = async () => {};
  deleted.length = 0;
  await db().$executeRaw`DELETE FROM rate_limit`;
  admin = as(await user({ isSuperAdmin: true }), "super");
});
afterAll(async () => {
  await db().$disconnect();
});

describe("approving a campaign", () => {
  it("publishes only the version the admin read", async () => {
    await organization("APPROVED");
    const { id, input, read } = await request();
    const seenAt = (await read()).updatedAt.toISOString();
    await saveOrgCampaign(id, { ...input, title: "Something else entirely" });

    expect(await approveCampaign(id, seenAt)).toMatch(/changed after/);
    expect(await approveCampaign(id, "")).toMatch(/changed after/);
    expect((await read()).isActive).toBe(false);
    // The switch in the list approves too, so it follows the same rule.
    expect(await setCampaignActive(id, true, new Date(seenAt))).toBe(false);
    expect(await setCampaignActive(id, true)).toBe(false);
    expect((await read()).isActive).toBe(false);

    const now = (await read()).updatedAt.toISOString();
    expect(await approveCampaign(id, now)).toBeNull();
    expect(await read()).toMatchObject({ isActive: true, review: "APPROVED" });
  });

  it("refuses an edit that lands just after the approval", async () => {
    await organization("APPROVED");
    const { id, input, read } = await request();
    const { updatedAt } = await read();
    // The save has read "PENDING"; the approval gets in before it writes.
    const campaigns = db().campaign;
    const find = campaigns.findFirst.bind(campaigns);
    const spy = vi.spyOn(campaigns, "findFirst").mockImplementationOnce(((
      args: Parameters<typeof find>[0],
    ) =>
      find(args).then(async (row) => {
        expect(await approveCampaign(id, updatedAt.toISOString())).toBeNull();
        return row;
      })) as unknown as typeof campaigns.findFirst);
    const result = await saveOrgCampaign(id, { ...input, title: "Swapped" });
    spy.mockRestore();
    expect(result).toMatchObject({ ok: false });
    expect(await read()).toMatchObject({
      isActive: true,
      title: { en: input.title },
    });
  });

  it("lets the publish switch work as before otherwise", async () => {
    await organization("APPROVED");
    const { id, read } = await request();
    expect(await setCampaignActive(id, true, (await read()).updatedAt)).toBe(
      true,
    );
    expect(await setCampaignActive(id, false)).toBe(true);
    expect(await setCampaignActive(id, true)).toBe(true);
    expect((await read()).isActive).toBe(true);
  });
});

describe("applications", () => {
  it("approves only the version the admin read", async () => {
    const { org } = await organization("SUBMITTED");
    const seenAt = org.updatedAt.toISOString();
    await db().organization.update({
      where: { id: org.id },
      data: { bankCode: "999999999" },
    });
    expect(await approveOrganization(org.id, seenAt)).toMatch(/changed after/);
    const now = await db().organization.findUniqueOrThrow({
      where: { id: org.id },
    });
    expect(
      await approveOrganization(org.id, now.updatedAt.toISOString()),
    ).toBeNull();
  });

  it("drops a file that finishes uploading after it was sent", async () => {
    const { org } = await organization("DRAFT");
    duringUpload = async () => {
      await db().organization.update({
        where: { id: org.id },
        data: { status: "SUBMITTED" },
      });
    };
    expect(await addDocument("OTHER", pdf())).toMatch(/can't be changed/);
    expect(deleted).toHaveLength(1);
    expect(
      await db().orgDocument.count({ where: { organizationId: org.id } }),
    ).toBe(0);
  });

  it("still adds, removes and checks documents before sending", async () => {
    const { org } = await organization("DRAFT");
    expect(await addDocument("OTHER", pdf())).toBeNull();
    expect(await addPerson("Amina Khan", "TRUSTEE", pdf())).toBeNull();
    const doc = await db().orgDocument.findFirstOrThrow({
      where: { organizationId: org.id },
    });
    await removeDocument(doc.id);
    expect(deleted).toEqual([doc.fileId]);
    expect(await submitApplication()).toMatch(/Fill in and save/);
  });

  it("limits how many files are kept and how fast they come", async () => {
    const { org } = await organization("DRAFT");
    await db().orgDocument.createMany({
      data: Array.from({ length: MAX_DOCUMENTS }, () => ({
        organizationId: org.id,
        kind: "OTHER" as const,
        fileId: randomUUID(),
        fileName: "a.pdf",
      })),
    });
    await db().orgPerson.createMany({
      data: Array.from({ length: MAX_PEOPLE }, () => ({
        organizationId: org.id,
        name: "Someone",
        role: "TRUSTEE" as const,
        idFileId: randomUUID(),
        idFileName: "a.pdf",
      })),
    });
    expect(await addDocument("OTHER", pdf())).toMatch(/20 documents at most/);
    expect(await addPerson("One More", "OWNER", pdf())).toMatch(/20 people/);

    await db().organization.update({
      where: { id: org.id },
      data: { status: "APPROVED" },
    });
    for (let i = 0; i < 30; i++) {
      expect(await uploadOrgCampaignPhoto(pdf())).toHaveProperty("url");
    }
    expect(await uploadOrgCampaignPhoto(pdf())).toEqual({
      error: "Too many uploads. Try again in an hour.",
    });
  });
});

describe("admins and organizations stay apart", () => {
  it("does not let an admin start an organization", async () => {
    const role = await db().role.create({
      data: { name: randomUUID(), description: "", permissions: [] },
    });
    for (const data of [{ isSuperAdmin: true }, { roleId: role.id }]) {
      const u = await user(data);
      member = { id: u.id, email: u.email, organizationId: null };
      const result = await startOrganization({ name: "Mine", country: "US" });
      expect(result).toMatchObject({ ok: false });
    }
    const donor = await user();
    member = { id: donor.id, email: donor.email, organizationId: null };
    expect(await startOrganization({ name: "Mine", country: "US" })).toEqual({
      ok: true,
    });
  });

  it("does not let a member approve their own organization or campaign", async () => {
    const { org, owner } = await organization("SUBMITTED");
    admin = as(owner, "super");
    expect(
      await approveOrganization(org.id, org.updatedAt.toISOString()),
    ).toMatch(/another admin/);
    await db().organization.update({
      where: { id: org.id },
      data: { status: "APPROVED" },
    });
    const { id, read } = await request();
    const { updatedAt } = await read();
    expect(await approveCampaign(id, updatedAt.toISOString())).toMatch(
      /another admin/,
    );
    expect(await setCampaignActive(id, true, updatedAt)).toBe(false);
  });
});

describe("moving a campaign to another organization", () => {
  const form = (organizationId: string) => ({
    titleEn: "Winter food parcels",
    titleUr: "",
    titleAr: "",
    descriptionEn: "Food parcels for families.",
    descriptionUr: "",
    descriptionAr: "",
    slug: `c-${randomUUID().slice(0, 8)}`,
    goal: "",
    imageId: "",
    isActive: false,
    category: "FUQARA" as const,
    organizationId,
    typeId: "",
  });

  it("is refused once anyone has started a gift", async () => {
    const { org: first } = await organization("APPROVED");
    const { org: second } = await organization("APPROVED");
    const made = await saveCampaign(null, form(first.id));
    if (!made.ok) throw new Error("not saved");
    // Without gifts it moves, and says so for the audit log.
    expect(await saveCampaign(made.id, form(second.id))).toEqual({
      ok: true,
      id: made.id,
      moved: { from: first.id, to: second.id },
    });
    await gift(made.id, "PENDING");
    for (const target of [first.id, ""]) {
      expect(await saveCampaign(made.id, form(target))).toMatchObject({
        ok: false,
        errors: { organizationId: expect.stringContaining("has donations") },
      });
    }
    // Everything else can still be edited.
    expect(await saveCampaign(made.id, form(second.id))).toEqual({
      ok: true,
      id: made.id,
    });
  });
});

describe("what an admin may see and do to other accounts", () => {
  it("shows giving only with the donations permission", async () => {
    const donor = await gift(null, "PAID");
    const u = await user();
    await db().donor.update({
      where: { id: donor.id },
      data: { userId: u.id },
    });
    const filters = parseUserFilters({ q: u.email });

    admin = as(await user(), ["users.view"]);
    const hidden = await userDetail(u.id);
    expect(hidden).toMatchObject({
      showGiving: false,
      givenCents: 0,
      gifts: 0,
      donations: [],
    });
    expect(hidden).not.toHaveProperty("donor");
    expect((await listUsers(filters)).rows[0].givenCents).toBe(0);

    admin = as(await user(), ["users.view", "donations.view"]);
    const shown = await userDetail(u.id);
    expect(shown).toMatchObject({ showGiving: true, givenCents: 5000 });
    expect(shown?.donations).toHaveLength(1);
    expect((await listUsers(filters)).rows[0].givenCents).toBe(5000);
  });

  it("lets only super admins sign another admin out", async () => {
    const session = (userId: string) =>
      db().session.create({
        data: {
          id: randomUUID(),
          token: randomUUID(),
          userId,
          expiresAt: new Date(Date.now() + 60_000),
        },
      });
    const boss = await user({ isSuperAdmin: true });
    const donor = await user();
    const staff = await user();
    const target = await session(boss.id);
    await Promise.all([session(donor.id), session(staff.id)]);

    admin = as(staff, ["users.view", "users.manage"]);
    expect(await revokeUserSession(boss.id, target.id)).toBe(0);
    expect(await revokeAllUserSessions(boss.id)).toBe(0);
    expect((await userDetail(boss.id))?.canSignOut).toBe(false);
    expect(await revokeAllUserSessions(donor.id)).toBe(1);
    expect(await revokeAllUserSessions(staff.id)).toBe(1);

    admin = as(await user({ isSuperAdmin: true }), "super");
    expect(await revokeAllUserSessions(boss.id)).toBe(1);
  });

  it("does not count a sign-in waiting for its code as failed", async () => {
    const u = await user();
    for (const reason of [CODE_NEEDED, "Wrong email or password"]) {
      await db().loginEvent.create({
        data: { userId: u.id, email: u.email, success: false, reason },
      });
    }
    expect((await userDetail(u.id))?.failed30).toBe(1);
    const failed = parseLoginFilters({ q: u.email, result: "failed" });
    expect((await listLogins(failed)).total).toBe(1);
    expect((await listLogins(parseLoginFilters({ q: u.email }))).total).toBe(2);
  });
});
