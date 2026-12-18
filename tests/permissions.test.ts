import { describe, expect, it } from "vitest";
import { can, type AdminUser } from "@/modules/admin/access";
import { ALL_PERMISSIONS, cleanPermissions } from "@/modules/admin/permissions";
import {
  categoryFromSlug,
  categorySlug,
  ZAKAT_CATEGORIES,
} from "@/modules/campaigns/categories";

const admin = (over: Partial<AdminUser>): AdminUser => ({
  id: "u1",
  name: "A",
  email: "a@example.test",
  superAdmin: false,
  roleName: "Reviewer",
  permissions: [],
  sessionId: "s1",
  twoFactorEnabled: true,
  ...over,
});

describe("permissions", () => {
  it("drops unknown names and adds view under manage", () => {
    expect(
      cleanPermissions(["campaigns.manage", "payouts.run", "logins.view"]),
    ).toEqual(["campaigns.view", "campaigns.manage", "logins.view"]);
  });

  it("keeps a fixed order without duplicates", () => {
    expect(
      cleanPermissions(["users.view", "donations.view", "users.view"]),
    ).toEqual(["donations.view", "users.view"]);
  });

  it("gives a role only what it lists", () => {
    const reviewer = admin({ permissions: ["campaigns.view"] });
    expect(can(reviewer, "campaigns.view")).toBe(true);
    expect(can(reviewer, "campaigns.manage")).toBe(false);
    expect(can(reviewer, "super")).toBe(false);
    expect(can(null, "campaigns.view")).toBe(false);
  });

  it("gives a super admin everything", () => {
    const owner = admin({ superAdmin: true });
    for (const p of ALL_PERMISSIONS) expect(can(owner, p)).toBe(true);
    expect(can(owner, "super")).toBe(true);
  });
});

describe("zakat categories", () => {
  it("has the eight categories of 9:60", () => {
    expect(ZAKAT_CATEGORIES).toHaveLength(8);
  });

  it("round-trips every web address", () => {
    for (const c of ZAKAT_CATEGORIES)
      expect(categoryFromSlug(categorySlug(c))).toBe(c);
  });

  it("ignores unknown addresses", () => {
    expect(categoryFromSlug("FUQARA")).toBeNull();
    expect(categoryFromSlug(undefined)).toBeNull();
    expect(categoryFromSlug(["fuqara"])).toBeNull();
  });
});
