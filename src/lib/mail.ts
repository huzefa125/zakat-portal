import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import type Mail from "nodemailer/lib/mailer";

const globalForMail = globalThis as unknown as { smtp?: Transporter };

/** One pooled SMTP connection set per process, reused for every message. */
function smtp(host: string) {
  const { SMTP_PORT, SMTP_USER, SMTP_PASSWORD } = process.env;
  const port = Number(SMTP_PORT || 587);
  return (globalForMail.smtp ??= nodemailer.createTransport({
    pool: true,
    maxConnections: 4,
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD },
  }));
}

type Address = { name?: string; email: string };

/** "Name <a@b.c>", "a@b.c" or { name, address } as Brevo's { name, email }. */
function toAddress(value: unknown): Address | null {
  if (!value) return null;
  if (typeof value === "object" && "address" in value) {
    const { name, address } = value as { name?: string; address: string };
    return { email: address, ...(name ? { name } : {}) };
  }
  const text = String(value).trim();
  const match = text.match(/^(.*)<([^>]+)>$/);
  if (!match) return { email: text };
  const name = match[1].trim().replace(/^"|"$/g, "");
  return { email: match[2].trim(), ...(name ? { name } : {}) };
}

function toList(value: Mail.Options["to"]): Address[] {
  const items = Array.isArray(value) ? value : value ? [value] : [];
  return items
    .flatMap((item) =>
      typeof item === "string"
        ? item.split(",").map(toAddress)
        : [toAddress(item)],
    )
    .filter((a): a is Address => a !== null);
}

/**
 * Sends through Brevo's HTTPS API. Hosts such as Railway block outgoing
 * SMTP ports, but not 443.
 */
async function sendWithBrevo(
  apiKey: string,
  message: Omit<Mail.Options, "from">,
  from: string,
) {
  const attachments = (message.attachments ?? []).map((a) => ({
    name: a.filename || "attachment",
    content: Buffer.isBuffer(a.content)
      ? a.content.toString("base64")
      : Buffer.from(String(a.content ?? "")).toString("base64"),
  }));
  const replyTo = toAddress(message.replyTo);
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify({
      sender: toAddress(from),
      to: toList(message.to),
      ...(replyTo ? { replyTo } : {}),
      subject: message.subject,
      ...(message.text ? { textContent: String(message.text) } : {}),
      ...(message.html ? { htmlContent: String(message.html) } : {}),
      ...(attachments.length ? { attachment: attachments } : {}),
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(
      `Brevo refused the email (${response.status}): ${await response.text()}`,
    );
  }
}

/**
 * Sends through Brevo's API when BREVO_API_KEY is set, otherwise through
 * SMTP. Without either, outside production, messages are saved as .eml
 * files in .mail/ instead.
 */
export async function sendMail(message: Omit<Mail.Options, "from">) {
  const { SMTP_HOST, MAIL_FROM, BREVO_API_KEY } = process.env;
  const from = MAIL_FROM || "The Hope Good <no-reply@example.org>";

  // Tests save every email as a file, whatever else is set.
  const toFiles = process.env.MAIL_TO_FILES === "1";

  if (BREVO_API_KEY && !toFiles) {
    await sendWithBrevo(BREVO_API_KEY, message, from);
    return;
  }

  if (SMTP_HOST && !toFiles) {
    await smtp(SMTP_HOST).sendMail({ ...message, from });
    return;
  }

  if (process.env.NODE_ENV === "production" && !process.env.MAIL_TO_FILES) {
    throw new Error("SMTP_HOST is not set");
  }
  const built = await nodemailer
    .createTransport({ streamTransport: true, buffer: true })
    .sendMail({ ...message, from });
  const folder = path.join(process.cwd(), process.env.MAIL_DIR || ".mail");
  await mkdir(folder, { recursive: true });
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.eml`;
  await writeFile(path.join(folder, name), built.message as Buffer);
}
