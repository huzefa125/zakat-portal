import { describe, expect, it } from "vitest";
import { mailLayout } from "@/lib/mail-layout";

const url = "https://example.org/verify?token=a&next=/org";

describe("mailLayout", () => {
  it("puts the link behind a button, not in the visible text", () => {
    const { html, text } = mailLayout({
      heading: "Verify your email",
      paragraphs: ["Hello"],
      button: { label: "Verify my email", url },
    });
    expect(html).toMatch(/<a href="https:[^"]*"[^>]*>Verify my email<\/a>/);
    expect(html.replace(/<[^>]*>/g, "")).not.toContain("example.org/verify");
    expect(text).toContain(url);
  });

  it("escapes everything people type", () => {
    const bad = `<img src=x onerror="a">`;
    const { html } = mailLayout({
      heading: bad,
      paragraphs: [bad],
      rows: [[bad, bad]],
      button: { label: bad, url: `https://x.org/"><b>` },
      note: bad,
      footer: bad,
    });
    expect(html).not.toContain("<img src=x");
    expect(html).not.toContain('"><b>');
  });

  it("reads right to left in Urdu and Arabic", () => {
    for (const locale of ["ur", "ar"] as const) {
      const { html } = mailLayout({ locale, heading: "x", paragraphs: ["y"] });
      expect(html).toContain('dir="rtl"');
    }
  });
});
