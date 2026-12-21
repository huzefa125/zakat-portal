import { redirect } from "next/navigation";
import { describe, expect, it } from "vitest";
import { authProblem } from "@/lib/auth-problem";
import { orProblem } from "@/lib/or-problem";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import ur from "../messages/ur.json";

describe("authProblem", () => {
  it("tells a failed captcha from an unverified email, both 403", () => {
    expect(authProblem({ status: 403, code: "VERIFICATION_FAILED" })).toBe(
      "captcha",
    );
    expect(authProblem({ status: 403, code: "EMAIL_NOT_VERIFIED" })).toBe(
      "unverified",
    );
  });

  it("never blames the password for a lost connection or a server fault", () => {
    for (const status of [0, 500, 503])
      expect(authProblem({ status })).toBe("noReply");
    expect(authProblem({ status: 401 })).toBe("refused");
    expect(authProblem({ status: 429 })).toBe("tooMany");
  });
});

describe("orProblem", () => {
  const lost = { ok: false };

  it("turns a failed call into a message", async () => {
    const action = async () => {
      throw new Error("Failed to fetch");
    };
    expect(await orProblem(action, lost)(lost, new FormData())).toBe(lost);
  });

  it("lets a redirect through", async () => {
    const action = async () => redirect("/org");
    await expect(
      orProblem<typeof lost, FormData>(action, lost)(lost, new FormData()),
    ).rejects.toThrow("NEXT_REDIRECT");
  });
});

it("has every error message in every language, with its numbers", () => {
  const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const other of [ur.Errors, ar.Errors]) {
    expect(Object.keys(other).sort()).toEqual(Object.keys(en.Errors).sort());
    for (const [key, text] of Object.entries(en.Errors)) {
      const translated = other[key as keyof typeof other];
      if (typeof text === "string")
        expect(holes(translated as string)).toEqual(holes(text));
    }
  }
});
