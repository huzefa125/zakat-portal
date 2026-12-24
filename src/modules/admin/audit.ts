import { headers } from "next/headers";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { ipHeader } from "@/lib/request";
import { currentAdmin, requireAdmin } from "./access";

/** What the audit log names each change. Shown on the audit log page. */
export const AUDIT_ACTIONS = {
  "campaign.create": "Created a campaign",
  "campaign.update": "Edited a campaign",
  "campaign.activate": "Turned a campaign on",
  "campaign.deactivate": "Turned a campaign off",
  "campaign.delete": "Deleted a campaign",
  "campaign.approve": "Approved an organization's campaign",
  "campaign.reject": "Rejected an organization's campaign",
  "campaign.changes": "Asked for changes to a campaign",
  "campaignType.create": "Added a campaign type",
  "campaignType.update": "Edited a campaign type",
  "campaignType.activate": "Turned a campaign type on",
  "campaignType.deactivate": "Turned a campaign type off",
  "campaignType.delete": "Deleted a campaign type",
  "organization.approve": "Approved an organization",
  "organization.info": "Asked an organization for more information",
  "organization.reject": "Rejected an organization",
  "organization.suspend": "Suspended an organization",
  "settings.fees": "Changed fees or fixed gift prices",
  "donations.export": "Downloaded donations as Excel",
  "payout.approve": "Gave a payout its first approval",
  "payout.final": "Gave a payout its final approval",
  "payout.reject": "Rejected a payout",
  "payout.paid": "Recorded a payout's bank transfer",
  "role.create": "Created a role",
  "role.update": "Edited a role",
  "role.delete": "Deleted a role",
  "user.add": "Added a user",
  "user.role": "Changed a user's access",
  "user.invite": "Sent an invite again",
  "user.signOutDevice": "Signed a user out of one device",
  "user.signOutAll": "Signed a user out everywhere",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTIONS;

/**
 * Records a change made in the admin panel. Call it after the change has
 * succeeded. It never throws: a logging problem must not undo or block the
 * change itself, so failures are only written to the server log.
 */
export async function audit(
  action: AuditAction,
  targetId?: string | null,
  details?: Prisma.InputJsonValue,
) {
  try {
    const admin = await currentAdmin();
    if (!admin) return;
    const ip = (await headers()).get(ipHeader)?.trim().slice(0, 64) || null;
    await db().auditLog.create({
      data: {
        userId: admin.id,
        userEmail: admin.email,
        action,
        targetId: targetId ?? null,
        details,
        ipAddress: ip,
      },
    });
  } catch (error) {
    console.error("audit", action, targetId, error);
  }
}

export const AUDIT_SORTS = ["time", "admin", "action"] as const;

export type AuditFilters = ListParams<(typeof AUDIT_SORTS)[number]> & {
  /** Admin email, or a record ID. */
  q: string;
};

export function parseAuditFilters(
  raw: Record<string, string | string[] | undefined>,
): AuditFilters {
  const q = raw.q;
  return {
    ...parseListParams(raw, AUDIT_SORTS, { sort: "time", dir: "desc" }),
    q: (Array.isArray(q) ? q[0] : q)?.trim().slice(0, 200) ?? "",
  };
}

/** The audit log, newest first. Super admins only. */
export async function listAudit(filters: AuditFilters) {
  await requireAdmin("super");
  const where: Prisma.AuditLogWhereInput = filters.q
    ? {
        OR: [
          { userEmail: { contains: filters.q.toLowerCase() } },
          { targetId: filters.q },
        ],
      }
    : {};
  const [rows, total] = await Promise.all([
    db().auditLog.findMany({
      where,
      orderBy:
        filters.sort === "admin"
          ? [{ userEmail: filters.dir }, { createdAt: "desc" }]
          : filters.sort === "action"
            ? [{ action: filters.dir }, { createdAt: "desc" }]
            : [{ createdAt: filters.dir }],
      ...pageWindow(filters),
    }),
    db().auditLog.count({ where }),
  ]);
  return { rows, total, pageCount: pageCountFor(total, filters.size) };
}
