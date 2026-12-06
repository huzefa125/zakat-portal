import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright-core";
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
  const html = `<!doctype html><html lang="${locale}" dir="${directionOf(locale)}"><meta charset="utf-8"><style>
    ${await fontCss(locale)}
    body { font-family: receipt, Arial, sans-serif; line-height: ${locale === "ur" ? 2.2 : 1.6}; color: #171717; }
    table { width: 100%; border-collapse: collapse; margin: 24px 0; }
    th, td { text-align: start; padding: 6px 0; border-bottom: 1px solid #ddd; }
    th { font-weight: normal; color: #555; width: 40%; }
  </style><h1>${escapeHtml(content.title)}</h1><p><bdi>${escapeHtml(content.organisation)}</bdi></p>
  <table>${rows}</table><p>${escapeHtml(content.statement)}</p></html>`;

  const browser = await chromium.launch({
    channel: process.env.CHROMIUM_CHANNEL || undefined,
  });
  try {
    const page = await browser.newPage({ javaScriptEnabled: false });
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({
      format: "Letter",
      margin: { top: "25mm", bottom: "25mm", left: "20mm", right: "20mm" },
    });
  } finally {
    await browser.close();
  }
}
