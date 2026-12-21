import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isOwnImageUrl } from "@/lib/cloudinary";
import { unsafeSettings } from "@/lib/production-check";
import { safePath } from "@/lib/safe-path";

afterEach(() => vi.unstubAllEnvs());

describe("where to go after signing in", () => {
  const origin = "https://zakat.example";
  it.each(["/", "/donate", "/ur/campaigns/food?a=1#give"])("keeps %s", (p) => {
    expect(safePath(p, origin)).toBe(p);
  });
  it.each([
    null,
    "",
    "donate",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "/\n/evil.example",
    "/\r\\evil.example",
    "/.//evil.example",
    "javascript:alert(1)",
  ])("sends %j to the home page", (next) => {
    expect(safePath(next, origin)).toBe("/");
  });
});

describe("photos from our own Cloudinary account", () => {
  const base = "https://res.cloudinary.com/mycloud/image/upload/";
  it("accepts what an upload returns, and nothing else", () => {
    vi.stubEnv("CLOUDINARY_URL", "cloudinary://1:x@mycloud");
    expect(isOwnImageUrl(`${base}v1712/campaigns/abc123.jpg`)).toBe(true);
    expect(isOwnImageUrl(`${base}v1712/orgs/c-1/campaigns/a_b.png`)).toBe(true);
    for (const rest of [
      "../../../other/image/upload/v1/a.jpg",
      "v1/../../../../other/image/upload/v1/a.jpg",
      "l_fetch:aHR0cHM6Ly9ldmls/v1/a.jpg",
      "w_9000,h_9000/v1/a.jpg",
      "v1/a.jpg?x=1",
      "v1//a.jpg",
    ]) {
      expect(isOwnImageUrl(base + rest), rest).toBe(false);
    }
  });
});

describe("settings on a live site", () => {
  const live = {
    NODE_ENV: "production",
    SITE_URL: "https://zakat.example",
    TURNSTILE_SECRET_KEY: "0x4AAAAAAA-real",
    STRIPE_SECRET_KEY: "sk_live_x",
  };
  const test = {
    ADMIN_2FA_OPTIONAL: "1",
    MAIL_TO_FILES: "1",
    TURNSTILE_SECRET_KEY: "1x0000000000000000000000000000000AA",
  };
  it("refuses test settings only on a live site", () => {
    expect(unsafeSettings(live)).toEqual([]);
    expect(unsafeSettings({ ...live, ...test })).toHaveLength(3);
    const local = { ...live, SITE_URL: "http://localhost:3200" };
    expect(unsafeSettings({ ...local, ...test })).toEqual([]);
    expect(
      unsafeSettings({ ...live, ...test, NODE_ENV: "development" }),
    ).toEqual([]);
  });

  it("allows only the test captcha while Stripe is in test mode", () => {
    const staging = { ...live, ...test, STRIPE_SECRET_KEY: "sk_test_x" };
    expect(unsafeSettings(staging)).toEqual([
      "ADMIN_2FA_OPTIONAL is on",
      "MAIL_TO_FILES is on",
    ]);
  });
});

describe("deployment files", () => {
  const read = (file: string) =>
    readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

  it("does not take a secret as a Docker build argument", () => {
    const args = [...read("Dockerfile").matchAll(/^ARG (\w+)/gm)].map(
      (m) => m[1],
    );
    expect(args).toEqual([
      "NEXT_PUBLIC_TURNSTILE_SITE_KEY",
      "CLOUDINARY_CLOUD_NAME",
    ]);
  });

  it.each([
    { CLOUDINARY_CLOUD_NAME: "mycloud", CLOUDINARY_URL: "" },
    { CLOUDINARY_CLOUD_NAME: "", CLOUDINARY_URL: "cloudinary://1:x@mycloud" },
  ])("allows our photos when built with %o", async (env) => {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    vi.resetModules();
    const { default: config } = await import("../next.config");
    expect(config.images?.remotePatterns).toEqual([
      expect.objectContaining({ pathname: "/mycloud/image/upload/**" }),
    ]);
  });

  it("does not build a default admin email into the seed script", () => {
    expect(read("scripts/seed-admin.ts")).not.toMatch(/@(gmail|outlook)\./);
  });
});
