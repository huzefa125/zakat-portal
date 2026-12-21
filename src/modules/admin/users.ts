import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { localized } from "@/modules/campaigns";
import { can, requireAdmin, type AdminUser } from "./access";
import { CODE_NEEDED } from "./login-events";

// Users, devices and sign-in history hold personal data (IPs), so each
// read and action checks its own permission.

const DAY = 86_400_000;

type Raw = Record<string, string | string[] | undefined>;

/** Columns each list can be sorted by. */
export const USER_SORTS = ["joined", "name", "email"] as const;
export const LOGIN_SORTS = ["time", "email", "result"] as const;
export const IP_SORTS = [
  "failures",
  "attempts",
  "accounts",
  "lastSeen",
] as const;

const search = z.string().trim().max(120).optional().catch(undefined);

/** Flattens Next.js searchParams; "all" and empty mean no filter. */
function flatten(params: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => {
      const v = Array.isArray(value) ? value[0] : value;
      return [key, v && v !== "all" ? v : undefined];
    }),
  );
}

const userFilters = z.object({
  q: search,
  role: z.enum(["admins", "donors", "orgs"]).optional().catch(undefined),
  verified: z.enum(["yes", "no"]).optional().catch(undefined),
});
export type UserFilters = z.infer<typeof userFilters> &
  ListParams<(typeof USER_SORTS)[number]>;
export const parseUserFilters = (params: Raw): UserFilters => ({
  ...userFilters.parse(flatten(params)),
  ...parseListParams(params, USER_SORTS, { sort: "joined", dir: "desc" }),
});

const loginFilters = z.object({
  q: search,
  result: z.enum(["success", "failed"]).optional().catch(undefined),
  view: z.enum(["attempts", "ips"]).catch("attempts").default("attempts"),
});
export type LoginFilters = z.infer<typeof loginFilters> & ListParams<string>;
export const parseLoginFilters = (params: Raw): LoginFilters => {
  const filters = loginFilters.parse(flatten(params));
  return {
    ...filters,
    ...(filters.view === "ips"
      ? parseListParams(params, IP_SORTS, { sort: "failures", dir: "desc" })
      : parseListParams(params, LOGIN_SORTS, { sort: "time", dir: "desc" })),
  };
};

/** Net paid total per donor, for the donors given. */
async function givingByDonor(donorIds: string[]) {
  if (!donorIds.length)
    return new Map<string, { cents: number; gifts: number }>();
  const rows = await db().donation.groupBy({
    by: ["donorId"],
    where: { status: "PAID", donorId: { in: donorIds } },
    _sum: { amountCents: true, refundedCents: true },
    _count: true,
  });
  return new Map(
    rows.map((r) => [
      r.donorId,
      {
        cents: (r._sum.amountCents ?? 0) - (r._sum.refundedCents ?? 0),
        gifts: r._count,
      },
    ]),
  );
}

const ADMIN_WHERE: Prisma.UserWhereInput = {
  OR: [{ isSuperAdmin: true }, { roleId: { not: null } }],
};

export async function listUsers(filters: UserFilters) {
  const admin = await requireAdmin("users.view");
  const where: Prisma.UserWhereInput = {};
  const and: Prisma.UserWhereInput[] = [];
  if (filters.role === "admins") and.push(ADMIN_WHERE);
  if (filters.role === "donors")
    and.push({ isSuperAdmin: false, roleId: null, orgMember: null });
  if (filters.role === "orgs") and.push({ orgMember: { isNot: null } });
  if (filters.verified) and.push({ emailVerified: filters.verified === "yes" });
  if (and.length) where.AND = and;
  if (filters.q) {
    where.OR = [
      { name: { contains: filters.q, mode: "insensitive" } },
      { email: { contains: filters.q.toLowerCase() } },
    ];
  }
  const now = new Date();

  const [users, total] = await Promise.all([
    db().user.findMany({
      where,
      orderBy:
        filters.sort === "name"
          ? [{ name: filters.dir }, { createdAt: "desc" }]
          : filters.sort === "email"
            ? [{ email: filters.dir }]
            : [{ createdAt: filters.dir }],
      ...pageWindow(filters),
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        isSuperAdmin: true,
        role: { select: { name: true } },
        createdAt: true,
        donor: { select: { id: true } },
        loginEvents: {
          where: { success: true },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true, ipAddress: true },
        },
        _count: { select: { sessions: { where: { expiresAt: { gt: now } } } } },
      },
    }),
    db().user.count({ where }),
  ]);

  // What people gave needs the donations permission as well.
  const showGiving = can(admin, "donations.view");
  const giving = await givingByDonor(
    showGiving ? users.flatMap((u) => (u.donor ? [u.donor.id] : [])) : [],
  );

  return {
    showGiving,
    total,
    pageCount: pageCountFor(total, filters.size),
    rows: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerified: u.emailVerified,
      role: u.isSuperAdmin ? "Super admin" : (u.role?.name ?? null),
      createdAt: u.createdAt,
      lastLoginAt: u.loginEvents[0]?.createdAt ?? null,
      lastIp: u.loginEvents[0]?.ipAddress ?? null,
      activeSessions: u._count.sessions,
      givenCents: u.donor ? (giving.get(u.donor.id)?.cents ?? 0) : 0,
    })),
  };
}

/** One account: devices signed in now, sign-in history and donations. */
export async function userDetail(id: string) {
  const admin = await requireAdmin("users.view");
  const user = await db().user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      isSuperAdmin: true,
      roleId: true,
      role: { select: { name: true } },
      orgMember: { select: { organization: { select: { name: true } } } },
      createdAt: true,
      accounts: { where: { providerId: "credential" }, select: { id: true } },
      sessions: {
        where: { expiresAt: { gt: new Date() } },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          updatedAt: true,
          expiresAt: true,
        },
      },
      loginEvents: {
        orderBy: { createdAt: "desc" },
        take: 50,
        select: {
          id: true,
          success: true,
          reason: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
        },
      },
      donor: {
        select: {
          id: true,
          donations: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
              id: true,
              amountCents: true,
              status: true,
              createdAt: true,
              campaign: { select: { title: true } },
            },
          },
        },
      },
    },
  });
  if (!user) return null;

  const showGiving = can(admin, "donations.view");
  const giving =
    showGiving && user.donor
      ? (await givingByDonor([user.donor.id])).get(user.donor.id)
      : undefined;
  const ips = new Set(
    user.loginEvents.flatMap((e) => (e.ipAddress ? [e.ipAddress] : [])),
  );

  const { donor, ...account } = user;
  return {
    ...account,
    /** Donations are left out unless the viewer may see donations. */
    showGiving,
    /** Whether the viewer may sign this account's devices out. */
    canSignOut: maySignOut(admin, user),
    /** The session the viewing owner is using, so it can be labelled. */
    viewerSessionId: admin.sessionId,
    /** False for an invited person who has not set a password yet. */
    hasPassword: user.accounts.length > 0,
    givenCents: giving?.cents ?? 0,
    gifts: giving?.gifts ?? 0,
    distinctIps: ips.size,
    failed30: user.loginEvents.filter(
      (e) =>
        !e.success &&
        e.reason !== CODE_NEEDED &&
        e.createdAt.getTime() > Date.now() - 30 * DAY,
    ).length,
    donations: (showGiving ? (donor?.donations ?? []) : []).map((d) => ({
      id: d.id,
      amountCents: d.amountCents,
      status: d.status,
      createdAt: d.createdAt,
      campaignTitle: d.campaign
        ? localized(d.campaign.title, "en")
        : "General fund",
    })),
  };
}

export type UserDetail = NonNullable<Awaited<ReturnType<typeof userDetail>>>;

/** Only super admins sign another admin out; anyone may sign themselves out. */
const maySignOut = (
  admin: AdminUser,
  target: { id: string; isSuperAdmin: boolean; roleId: string | null },
) =>
  can(admin, "users.manage") &&
  (admin.superAdmin ||
    target.id === admin.id ||
    (!target.isSuperAdmin && !target.roleId));

async function requireSignOut(userId: string) {
  const admin = await requireAdmin("users.manage");
  const target = await db().user.findUnique({
    where: { id: userId },
    select: { id: true, isSuperAdmin: true, roleId: true },
  });
  return target !== null && maySignOut(admin, target);
}

/** Signs one device out. Returns how many sessions were removed. */
export async function revokeUserSession(userId: string, sessionId: string) {
  if (!(await requireSignOut(userId))) return 0;
  const { count } = await db().session.deleteMany({
    where: { id: sessionId, userId },
  });
  return count;
}

/** Signs an account out everywhere. */
export async function revokeAllUserSessions(userId: string) {
  if (!(await requireSignOut(userId))) return 0;
  const { count } = await db().session.deleteMany({ where: { userId } });
  return count;
}

/** Headline numbers for the last 24 hours of sign-ins. */
export async function loginStats() {
  await requireAdmin("logins.view");
  const since = new Date(Date.now() - DAY);
  const [rows] = await db().$queryRaw<
    [{ attempts: bigint; failed: bigint; ips: bigint; accounts: bigint }]
  >`
    SELECT COUNT(*) AS attempts,
           COUNT(*) FILTER (WHERE NOT success AND reason IS DISTINCT FROM ${CODE_NEEDED}) AS failed,
           COUNT(DISTINCT "ipAddress") AS ips,
           COUNT(DISTINCT "userId") FILTER (WHERE success) AS accounts
    FROM "LoginEvent" WHERE "createdAt" >= ${since}
  `;
  return {
    attempts: Number(rows.attempts),
    failed: Number(rows.failed),
    ips: Number(rows.ips),
    accounts: Number(rows.accounts),
  };
}

/** Every sign-in attempt, newest first. Search matches an email or an exact IP. */
export async function listLogins(filters: LoginFilters) {
  await requireAdmin("logins.view");
  const where: Prisma.LoginEventWhereInput = {};
  if (filters.result) where.success = filters.result === "success";
  // A password step still waiting for its code is neither.
  if (filters.result === "failed") where.NOT = { reason: CODE_NEEDED };
  if (filters.q) {
    where.OR = [
      { email: { contains: filters.q.toLowerCase() } },
      { ipAddress: filters.q },
    ];
  }
  const [rows, total] = await Promise.all([
    db().loginEvent.findMany({
      where,
      orderBy:
        filters.sort === "email"
          ? [{ email: filters.dir }, { createdAt: "desc" }]
          : filters.sort === "result"
            ? [{ success: filters.dir }, { createdAt: "desc" }]
            : [{ createdAt: filters.dir }],
      ...pageWindow(filters),
      select: {
        id: true,
        email: true,
        success: true,
        reason: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        user: { select: { id: true, name: true } },
      },
    }),
    db().loginEvent.count({ where }),
  ]);
  return {
    rows,
    total,
    pageCount: pageCountFor(total, filters.size),
  };
}

/**
 * Sign-ins grouped by IP: the busiest failing addresses first, which is how
 * password guessing shows up.
 */
export async function ipSummary(
  q?: string,
  order: { sort: string; dir: "asc" | "desc" } = {
    sort: "failures",
    dir: "desc",
  },
) {
  await requireAdmin("logins.view");
  const rows = await db().$queryRaw<
    {
      ip: string;
      attempts: bigint;
      failures: bigint;
      accounts: bigint;
      firstSeen: Date;
      lastSeen: Date;
    }[]
  >`
    SELECT "ipAddress" AS ip,
           COUNT(*) AS attempts,
           COUNT(*) FILTER (WHERE NOT success AND reason IS DISTINCT FROM ${CODE_NEEDED}) AS failures,
           COUNT(DISTINCT email) AS accounts,
           MIN("createdAt") AS "firstSeen",
           MAX("createdAt") AS "lastSeen"
    FROM "LoginEvent"
    WHERE "ipAddress" IS NOT NULL
      AND (${q ?? null}::text IS NULL OR "ipAddress" = ${q ?? null}
           OR email LIKE '%' || lower(${q ?? null}::text) || '%')
    GROUP BY 1
    ORDER BY failures DESC, "lastSeen" DESC
    LIMIT 200
  `;
  const list = rows.map((r) => ({
    ip: r.ip,
    attempts: Number(r.attempts),
    failures: Number(r.failures),
    accounts: Number(r.accounts),
    firstSeen: r.firstSeen,
    lastSeen: r.lastSeen,
  }));
  // The 200 busiest addresses, in the order asked for.
  const key = (IP_SORTS as readonly string[]).includes(order.sort)
    ? (order.sort as (typeof IP_SORTS)[number])
    : "failures";
  const sign = order.dir === "asc" ? 1 : -1;
  return list.sort((a, b) => sign * (Number(a[key]) - Number(b[key])));
}
