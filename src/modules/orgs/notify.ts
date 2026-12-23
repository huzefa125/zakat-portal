import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { mailLayout } from "@/lib/mail-layout";

const site = () => process.env.SITE_URL || "http://localhost:3000";

/**
 * Emails the admins who can act on organizations and their campaigns: super
 * admins, and roles that can manage organizations or campaigns. Failures are
 * logged: a lost email must never undo a change.
 */
export async function notifyAdmins(subject: string, text: string) {
  try {
    const admins = await db().user.findMany({
      where: {
        OR: [
          { isSuperAdmin: true },
          {
            role: {
              permissions: {
                hasSome: ["organizations.manage", "campaigns.manage"],
              },
            },
          },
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
          label: "Review in the admin panel",
          url: `${site()}/admin/organizations`,
        },
      }),
    });
  } catch (error) {
    console.error(`Admin email "${subject}" failed`, error);
  }
}

/** Emails the organization and its portal users. Failures are logged. */
export async function notifyOrg(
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
    const to = [
      ...new Set([org.email, ...org.members.map((m) => m.user.email)]),
    ];
    await sendMail({
      to,
      subject: `The Hope Good: ${subject}`,
      ...mailLayout({
        heading: subject,
        paragraphs: text.split(/\n{2,}/),
        button: { label: "Open your portal", url: `${site()}/org` },
      }),
    });
  } catch (error) {
    console.error(`Organization email "${subject}" failed`, error);
  }
}
