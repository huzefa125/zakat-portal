import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright-core";
import { directionOf, type AppLocale } from "@/i18n/routing";

const fonts: Partial<Record<AppLocale, string>> = {
  ur: "@fontsource/noto-nastaliq-urdu/files/noto-nastaliq-urdu-arabic-400-normal.woff2",
  ar: "@fontsource/noto-naskh-arabic/files/noto-naskh-arabic-arabic-400-normal.woff2",
};

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function fontCss(locale: AppLocale) {
  const file = fonts[locale];
  if (!file) return "";
  const data = await readFile(path.join(process.cwd(), "node_modules", file));
  return `@font-face { font-family: receipt; src: url(data:font/woff2;base64,${data.toString("base64")}) format("woff2"); }`;
}

export type ReceiptContent = {
  title: string;
  organisation: string;
  rows: [label: string, value: string][];
  /** A list under the summary, such as every gift in an annual statement. */
  table?: { head: string[]; rows: string[][] };
  statement: string;
};

/**
 * Printed with a headless browser because it shapes and orders Urdu and
 * Arabic text correctly, which PDF libraries do not.
 */
export async function renderReceiptPdf(
  locale: AppLocale,
  content: ReceiptContent,
) {
  const rows = content.rows
    .map(
      ([label, value]) =>
        `<tr><th>${escapeHtml(label)}</th><td><bdi>${escapeHtml(value)}</bdi></td></tr>`,
    )
    .join("");
  const cells = (tag: "th" | "td", values: string[]) =>
    values
      .map((value) => `<${tag}><bdi>${escapeHtml(value)}</bdi></${tag}>`)
      .join("");
  const list = content.table
    ? `<table class="list"><thead><tr>${cells("th", content.table.head)}</tr></thead><tbody>${content.table.rows
        .map((row) => `<tr>${cells("td", row)}</tr>`)
        .join("")}</tbody></table>`
    : "";
  const html = `<!doctype html><html lang="${locale}" dir="${directionOf(locale)}"><meta charset="utf-8"><style>
    ${await fontCss(locale)}
    body { font-family: receipt, Arial, sans-serif; line-height: ${locale === "ur" ? 2.2 : 1.6}; color: #171717; }
    table { width: 100%; border-collapse: collapse; margin: 24px 0; }
    th, td { text-align: start; padding: 6px 0; border-bottom: 1px solid #ddd; }
    th { font-weight: normal; color: #555; width: 40%; }
    .list th { width: auto; font-size: 0.85em; }
    .list td { font-size: 0.9em; }
    .list tr { break-inside: avoid; }
  </style><h1>${escapeHtml(content.title)}</h1><p><bdi>${escapeHtml(content.organisation)}</bdi></p>
  <table>${rows}</table>${list}<p>${escapeHtml(content.statement)}</p></html>`;

  // Each receipt gets its own context: isolated, and cheap to open.
  const context = await (
    await browser()
  ).newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({
      format: "Letter",
      margin: { top: "25mm", bottom: "25mm", left: "20mm", right: "20mm" },
    });
  } finally {
    await context.close();
  }
}

let shared: Promise<Browser> | undefined;

/** One browser per process, started on first use and restarted if it dies. */
function browser() {
  return (shared ??= chromium
    .launch({ channel: process.env.CHROMIUM_CHANNEL || undefined })
    .then((started) => {
      started.on("disconnected", () => (shared = undefined));
      return started;
    })
    .catch((error) => {
      shared = undefined;
      throw error;
    }));
}

/** Closes the shared browser, for a clean worker shutdown. */
export async function closeReceiptBrowser() {
  const current = shared;
  shared = undefined;
  if (current) await (await current).close().catch(() => {});
}
