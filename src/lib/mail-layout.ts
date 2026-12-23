import { directionOf, type AppLocale } from "@/i18n/routing";

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type MailContent = {
  locale?: AppLocale;
  heading: string;
  /** Plain text; a line break inside one is kept. */
  paragraphs: string[];
  /** Label and value lines, such as a receipt's date and total. */
  rows?: [label: string, value: string][];
  button?: { label: string; url: string };
  /** Small print under the button. */
  note?: string;
  /** Who the email is from, at the bottom. */
  footer?: string;
};

const SERIF = "Georgia,'Times New Roman',serif";
const SANS = "'Segoe UI',Helvetica,Arial,sans-serif";

/**
 * The site's email design, as the `text` and `html` of a message. Styles are
 * inline and the layout is tables because mail apps ignore most other CSS.
 * The link behind the button is written out only in the plain text version.
 */
export function mailLayout(content: MailContent) {
  const { heading, paragraphs, rows = [], button, note } = content;
  const locale = content.locale ?? "en";
  const footer = content.footer ?? "The Hope Good";
  const site = process.env.SITE_URL || "http://localhost:3000";
  const start = directionOf(locale) === "rtl" ? "right" : "left";
  const end = start === "left" ? "right" : "left";
  // Nastaliq letters are tall and need the room.
  const lineHeight = locale === "ur" ? 2.1 : 1.65;

  const text = [
    ...paragraphs,
    rows.map(([label, value]) => `${label}: ${value}`).join("\n"),
    button && `${button.label}:\n${button.url}`,
    note,
    footer,
  ]
    .filter(Boolean)
    .join("\n\n");

  const line = (value: string) => escapeHtml(value).replace(/\r?\n/g, "<br>");
  const body = paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-size:16px;line-height:${lineHeight};color:#3a3d3b;">${line(p)}</p>`,
    )
    .join("");
  const cell = "padding:12px 16px;font-size:14px;line-height:1.6;";
  const table = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;background:#f3f6f2;border-radius:12px;">${rows
        .map(([label, value], i) => {
          const rule = i ? "border-top:1px solid #dde5de;" : "";
          return `<tr><td align="${start}" style="${cell}${rule}color:#5f6360;">${escapeHtml(label)}</td><td align="${end}" style="${cell}${rule}color:#1b1b1b;font-weight:600;"><bdi>${escapeHtml(value)}</bdi></td></tr>`;
        })
        .join("")}</table>`
    : "";
  const action = button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:12px auto 24px;"><tr><td align="center" bgcolor="#0b4f35" style="border-radius:999px;background:#0b4f35;"><a href="${escapeHtml(button.url)}" target="_blank" style="display:inline-block;padding:15px 36px;font-family:${SANS};font-size:16px;font-weight:600;line-height:1.4;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(button.label)}</a></td></tr></table>`
    : "";
  const small = note
    ? `<p style="margin:0;padding-top:16px;border-top:1px solid #e7e4db;font-size:13px;line-height:${lineHeight};color:#5f6360;">${line(note)}</p>`
    : "";

  const html = `<!doctype html>
<html lang="${locale}" dir="${directionOf(locale)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f8f5ee;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(paragraphs.join(" ").slice(0, 140))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f8f5ee" style="background:#f8f5ee;">
<tr><td align="center" style="padding:32px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${SANS};">
<tr><td align="center" bgcolor="#083d29" style="padding:28px 24px 24px;background:#083d29;border-radius:20px 20px 0 0;">
<table role="presentation" cellpadding="0" cellspacing="0" align="center"><tr><td align="center" bgcolor="#ffffff" style="padding:8px;background:#ffffff;border-radius:16px;"><img src="${escapeHtml(site)}/images/logo.png" width="56" height="56" alt="" style="display:block;border:0;"></td></tr></table>
<p dir="ltr" style="margin:14px 0 0;font-family:${SERIF};font-size:20px;line-height:1.3;color:#ffffff;">The Hope Good</p>
</td></tr>
<tr><td height="4" bgcolor="#e0a526" style="height:4px;font-size:0;line-height:0;background:#e0a526;">&nbsp;</td></tr>
<tr><td align="${start}" bgcolor="#ffffff" style="padding:36px 32px 32px;background:#ffffff;border-radius:0 0 20px 20px;">
<h1 style="margin:0 0 18px;font-family:${SERIF};font-size:26px;font-weight:normal;line-height:${locale === "ur" ? 1.9 : 1.3};color:#083d29;">${escapeHtml(heading)}</h1>
${body}${table}${action}${small}
</td></tr>
<tr><td align="center" style="padding:22px 24px 0;font-size:12px;line-height:1.6;color:#5f6360;"><bdi>${escapeHtml(footer)}</bdi></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { text, html };
}
