// Public interface of the contact module: the "Contact us" form.
import { z } from "zod";
import { sendMail } from "@/lib/mail";
import { mailLayout } from "@/lib/mail-layout";

export const topics = ["general", "donation", "receipt", "campaign"] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().max(200),
  topic: z.enum(topics),
  message: z.string().trim().min(10).max(5000),
});

export type ContactMessage = z.infer<typeof contactSchema>;

/** Where messages go. Unset means the form is switched off. */
export const contactInbox = () => process.env.CONTACT_EMAIL?.trim() || null;

/** Has the sender as Reply-To, so staff can answer directly. */
export async function sendContactMessage(message: ContactMessage, to: string) {
  const name = message.name.replace(/[\r\n]+/g, " ");
  await sendMail({
    to,
    replyTo: { name, address: message.email },
    subject: `Contact form (${message.topic}): ${name}`,
    ...mailLayout({
      heading: "New contact message",
      paragraphs: [message.message],
      rows: [
        ["From", name],
        ["Email", message.email],
        ["Topic", message.topic],
      ],
      note: "Reply to this email to answer the sender.",
    }),
  });
}
