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

/**
 * Sends through SMTP (Amazon SES). Without SMTP settings, outside production,
 * messages are saved as .eml files in .mail/ instead.
 */
export async function sendMail(message: Omit<Mail.Options, "from">) {
  const { SMTP_HOST, MAIL_FROM } = process.env;
  const from = MAIL_FROM || "Zakat Portal <no-reply@example.org>";

  if (SMTP_HOST) {
    await smtp(SMTP_HOST).sendMail({ ...message, from });
    return;
  }

  if (process.env.NODE_ENV === "production" && !process.env.MAIL_TO_FILES) {
    throw new Error("SMTP_HOST is not set");
  }
  const built = await nodemailer
    .createTransport({ streamTransport: true, buffer: true })
    .sendMail({ ...message, from });
  const folder = path.join(process.cwd(), ".mail");
  await mkdir(folder, { recursive: true });
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.eml`;
  await writeFile(path.join(folder, name), built.message as Buffer);
}
