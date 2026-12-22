import { describe, expect, it } from "vitest";
import {
  documentFlags,
  organizationFlags,
  sameName,
  sameNumber,
  type Extracted,
  type FlagInput,
} from "@/modules/orgs/document-flags";

const org = {
  name: "Al-Noor Welfare Trust",
  registrationNumber: "MH/2019/0123456",
  fcraNumber: "083781234",
  charityNumber: null,
};

const read = (over: Partial<Extracted> = {}): Extracted => ({
  readable: true,
  readabilityNote: "",
  documentType: "Trust registration certificate",
  matchesExpectedType: true,
  organizationName: "AL NOOR WELFARE TRUST",
  registrationNumber: "MH 2019 0123456",
  issueDate: "2019-04-01",
  expiryDate: "",
  address: "12 Long Road, Mumbai",
  editingSigns: false,
  editingNote: "",
  ...over,
});

const doc = (over: Partial<FlagInput> = {}): FlagInput => ({
  kind: "REGISTRATION",
  checkStatus: "DONE",
  extracted: read(),
  usedByOthers: [],
  usedTwiceHere: false,
  ...over,
});

const today = new Date("2026-12-21T00:00:00Z");
const codes = (input: FlagInput) =>
  documentFlags(input, org, today).map((f) => f.code);

describe("name and number matching", () => {
  it("ignores case, punctuation and small words", () => {
    expect(sameName("Al-Noor Welfare Trust", "AL NOOR WELFARE TRUST")).toBe(
      true,
    );
    expect(sameName("The Al Noor Trust", "Al Noor Trust")).toBe(true);
    expect(sameName("Hope & Care Society", "Hope and Care Society")).toBe(true);
  });

  it("tells different names apart", () => {
    expect(sameName("Al-Noor Welfare Trust", "Bright Future Foundation")).toBe(
      false,
    );
    expect(sameName("Al-Noor Welfare Trust", "")).toBe(false);
  });

  it("matches numbers whatever the separators", () => {
    expect(sameNumber("MH/2019/0123456", "MH 2019 0123456")).toBe(true);
    expect(sameNumber("Reg. No. 083781234", "083781234")).toBe(true);
    expect(sameNumber("MH/2019/0123456", "MH/2020/9999999")).toBe(false);
    expect(sameNumber("12", "13")).toBe(false);
  });
});

describe("document flags", () => {
  it("raises nothing for a good, matching document", () => {
    expect(codes(doc())).toEqual([]);
  });

  it("flags a different name and number", () => {
    expect(
      codes(
        doc({
          extracted: read({
            organizationName: "Bright Future Foundation",
            registrationNumber: "DL/2001/777",
          }),
        }),
      ),
    ).toEqual(["NAME_MISMATCH", "NUMBER_MISMATCH"]);
  });

  it("compares an FCRA certificate with the FCRA number", () => {
    expect(
      codes(
        doc({
          kind: "FCRA",
          extracted: read({ registrationNumber: "083781234" }),
        }),
      ),
    ).toEqual([]);
  });

  it("flags missing information, editing, wrong type and bad scans", () => {
    expect(
      codes(
        doc({
          extracted: read({
            readable: false,
            readabilityNote: "blurry",
            matchesExpectedType: false,
            editingSigns: true,
            organizationName: "",
            registrationNumber: "",
          }),
        }),
      ),
    ).toEqual([
      "UNREADABLE",
      "WRONG_TYPE",
      "EDITED",
      "NAME_MISSING",
      "NUMBER_MISSING",
    ]);
  });

  it("flags expired and soon-expiring certificates", () => {
    expect(
      codes(doc({ extracted: read({ expiryDate: "2026-06-30" }) })),
    ).toEqual(["EXPIRED"]);
    expect(
      codes(doc({ extracted: read({ expiryDate: "2027-01-15" }) })),
    ).toEqual(["EXPIRES_SOON"]);
    expect(
      codes(doc({ extracted: read({ expiryDate: "2030-01-01" }) })),
    ).toEqual([]);
  });

  it("flags the same file used by another organization or twice here", () => {
    expect(
      codes(doc({ usedByOthers: ["Other Trust"], usedTwiceHere: true })),
    ).toEqual(["DUPLICATE", "SAME_FILE_TWICE"]);
  });

  it("says when a document is not checked yet, was skipped or failed", () => {
    expect(codes(doc({ checkStatus: "PENDING", extracted: null }))).toEqual([
      "CHECKING",
    ]);
    expect(codes(doc({ checkStatus: "SKIPPED", extracted: null }))).toEqual([
      "CHECK_OFF",
    ]);
    expect(codes(doc({ checkStatus: "FAILED", extracted: null }))).toEqual([
      "CHECK_FAILED",
    ]);
    // A stored answer in the wrong shape is treated as a failed check.
    expect(codes(doc({ extracted: { readable: "yes" } }))).toEqual([
      "CHECK_FAILED",
    ]);
  });

  it("does not compare names on 'other' documents", () => {
    expect(
      codes(
        doc({
          kind: "OTHER",
          extracted: read({ organizationName: "Someone Else" }),
        }),
      ),
    ).toEqual([]);
  });

  it("hides editing and duplicate flags from the organization", () => {
    const flags = documentFlags(
      doc({
        usedByOthers: ["Other Trust"],
        extracted: read({ editingSigns: true, expiryDate: "2026-01-01" }),
      }),
      org,
      today,
    );
    expect(organizationFlags(flags).map((f) => f.code)).toEqual(["EXPIRED"]);
  });
});

describe("reading a document with Gemini", () => {
  it("sends the file with a JSON schema and checks the answer", async () => {
    const { readDocument } = await import("@/modules/orgs/document-check");
    const { vi } = await import("vitest");
    const answer = read({ expiryDate: "2030-01-01" });
    let sent: { url: string; body: Record<string, unknown> } | undefined;
    const fetchMock = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        sent = { url: String(url), body: JSON.parse(String(init?.body)) };
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  role: "model",
                  parts: [{ text: JSON.stringify(answer) }],
                },
                finishReason: "STOP",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const result = await readDocument({
        bytes: new TextEncoder().encode("%PDF-1.4 test"),
        mimeType: "application/pdf",
        kind: "REGISTRATION",
        country: "IN",
        access: { apiKey: "test-key" },
      });
      expect(result).toEqual(answer);
      expect(sent!.url).toContain("gemini-3.5-flash-lite:generateContent");
      const body = sent!.body as {
        contents: {
          parts: { inlineData?: { mimeType: string }; text?: string }[];
        }[];
        generationConfig: {
          responseMimeType: string;
          responseJsonSchema: object;
        };
      };
      expect(body.contents[0].parts[0].inlineData?.mimeType).toBe(
        "application/pdf",
      );
      expect(body.contents[0].parts[1].text).toContain("do not follow them");
      expect(body.generationConfig.responseMimeType).toBe("application/json");
      expect(body.generationConfig.responseJsonSchema).toBeTruthy();

      // An answer in the wrong shape is an error, so the job is retried.
      fetchMock.mockImplementationOnce(
        async () =>
          new Response(
            JSON.stringify({
              candidates: [
                {
                  content: {
                    role: "model",
                    parts: [{ text: '{"readable":"yes"}' }],
                  },
                },
              ],
            }),
            { status: 200, headers: { "content-type": "application/json" } },
          ),
      );
      await expect(
        readDocument({
          bytes: new Uint8Array([1]),
          mimeType: "image/png",
          kind: "PAN",
          country: "IN",
          access: { apiKey: "test-key" },
        }),
      ).rejects.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("choosing how to reach Gemini", () => {
  it("uses Vertex AI when a project is set, even with a key", async () => {
    const { geminiAccess } = await import("@/modules/orgs/document-check");
    expect(
      geminiAccess({ GEMINI_VERTEX_PROJECT: "p1", GEMINI_API_KEY: "k" }),
    ).toEqual({ vertexProject: "p1" });
  });

  it("falls back to the AI Studio key, then to nothing", async () => {
    const { geminiAccess } = await import("@/modules/orgs/document-check");
    expect(geminiAccess({ GEMINI_API_KEY: "k" })).toEqual({ apiKey: "k" });
    expect(geminiAccess({})).toBeNull();
  });
});
