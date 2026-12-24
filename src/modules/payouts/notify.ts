import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { mailLayout } from "@/lib/mail-layout";
import type { Permission } from "@/modules/admin/permissions";

const site = () => process.env.SITE_URL || "http://localhost:3000";

/**
 * Emails the admins who can take the next step on a payout: super admins
 * and roles with the given permission. Failures are logged: a lost email
 * must never undo a change.
 */
export async function notifyPayoutAdmins(
  permission: Permission,
  payoutId: string,
  subject: string,
  text: string,
) {
  try {
    const admins = await db().user.findMany({
      where: {
        OR: [
          { isSuperAdmin: true },
          { role: { permissions: { has: permission } } },
        ],
      },
      select: { email: true },
    });
    if (!admins.length) return;
    await sendMail({
      to: admins.map((a) => a.email),
      subject: `[The Hope Good] ${subject}`,
      ...mailLayout({
        heading: subject,
        paragraphs: text.split(/\n{2,}/),
        button: {
          label: "Open the payout",
          url: `${site()}/admin/payouts/${payoutId}`,
        },
      }),
    });
  } catch (error) {
    console.error(`Payout email "${subject}" failed`, error);
  }
}

/** Emails the organization and its portal users. Failures are logged. */
export async function notifyPayoutOrg(
  organizationId: string,
  subject: string,
  text: string,
) {
  try {
    const org = await db().organization.findUnique({
      where: { id: organizationId },
      select: {
        email: true,
        members: { select: { user: { select: { email: true } } } },
      },
    });
    if (!org) return;
    await sendMail({
      to: [...new Set([org.email, ...org.members.map((m) => m.user.email)])],
      subject: `The Hope Good: ${subject}`,
      ...mailLayout({
        heading: subject,
        paragraphs: text.split(/\n{2,}/),
        button: { label: "Open your payouts", url: `${site()}/org/payouts` },
      }),
    });
  } catch (error) {
    console.error(`Organization payout email "${subject}" failed`, error);
  }
}
