import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { localized } from "@/modules/campaigns";
import { requireAdmin } from "./access";

/** Users, devices and sign-in history: owners only, as IPs are personal data. */
const OWNER = ["OWNER"] as const;

export const LIST_PAGE_SIZE = 50;

const DAY = 86_400_000;

const page = z.coerce.number().int().min(1).max(10_000).catch(1).default(1);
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
  role: z.enum(["admins", "donors"]).optional().catch(undefined),
  page,
});
export type UserFilters = z.infer<typeof userFilters>;
export const parseUserFilters = (
  params: Record<string, string | string[] | undefined>,
) => userFilters.parse(flatten(params));

const loginFilters = z.object({
  q: search,
  result: z.enum(["success", "failed"]).optional().catch(undefined),
  view: z.enum(["attempts", "ips"]).catch("attempts").default("attempts"),
  page,
});
export type LoginFilters = z.infer<typeof loginFilters>;
export const parseLoginFilters = (
  params: Record<string, string | string[] | undefined>,
) => loginFilters.parse(flatten(params));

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

export async function listUsers(filters: UserFilters) {
  await requireAdmin(OWNER);
  const where: Prisma.UserWhereInput = {};
  if (filters.role === "admins") where.adminRole = { not: null };
  if (filters.role === "donors") where.adminRole = null;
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
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * LIST_PAGE_SIZE,
      take: LIST_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        adminRole: true,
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

  const giving = await givingByDonor(
    users.flatMap((u) => (u.donor ? [u.donor.id] : [])),
  );

  return {
    total,
    pageCount: Math.max(1, Math.ceil(total / LIST_PAGE_SIZE)),
    rows: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      emailVerified: u.emailVerified,
      role: u.adminRole,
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
  const admin = await requireAdmin(OWNER);
  const user = await db().user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      adminRole: true,
      createdAt: true,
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

  const giving = user.donor
    ? (await givingByDonor([user.donor.id])).get(user.donor.id)
    : undefined;
  const ips = new Set(
    user.loginEvents.flatMap((e) => (e.ipAddress ? [e.ipAddress] : [])),
  );

  return {
    ...user,
    /** The session the viewing owner is using, so it can be labelled. */
    viewerSessionId: admin.sessionId,
    givenCents: giving?.cents ?? 0,
    gifts: giving?.gifts ?? 0,
    distinctIps: ips.size,
    failed30: user.loginEvents.filter(
      (e) => !e.success && e.createdAt.getTime() > Date.now() - 30 * DAY,
    ).length,
    donations: (user.donor?.donations ?? []).map((d) => ({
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

/** Signs one device out. Returns how many sessions were removed. */
export async function revokeUserSession(userId: string, sessionId: string) {
  await requireAdmin(OWNER);
  const { count } = await db().session.deleteMany({
    where: { id: sessionId, userId },
  });
  return count;
}

/** Signs an account out everywhere. */
export async function revokeAllUserSessions(userId: string) {
  await requireAdmin(OWNER);
  const { count } = await db().session.deleteMany({ where: { userId } });
  return count;
}

/** Headline numbers for the last 24 hours of sign-ins. */
export async function loginStats() {
  await requireAdmin(OWNER);
  const since = new Date(Date.now() - DAY);
  const [rows] = await db().$queryRaw<
    [{ attempts: bigint; failed: bigint; ips: bigint; accounts: bigint }]
  >`
    SELECT COUNT(*) AS attempts,
           COUNT(*) FILTER (WHERE NOT success) AS failed,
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
  await requireAdmin(OWNER);
  const where: Prisma.LoginEventWhereInput = {};
  if (filters.result) where.success = filters.result === "success";
  if (filters.q) {
    where.OR = [
      { email: { contains: filters.q.toLowerCase() } },
      { ipAddress: filters.q },
    ];
  }
  const [rows, total] = await Promise.all([
    db().loginEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * LIST_PAGE_SIZE,
      take: LIST_PAGE_SIZE,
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
    pageCount: Math.max(1, Math.ceil(total / LIST_PAGE_SIZE)),
  };
}

/**
 * Sign-ins grouped by IP: the busiest failing addresses first, which is how
 * password guessing shows up.
 */
export async function ipSummary(q?: string) {
  await requireAdmin(OWNER);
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
           COUNT(*) FILTER (WHERE NOT success) AS failures,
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
  return rows.map((r) => ({
    ip: r.ip,
    attempts: Number(r.attempts),
    failures: Number(r.failures),
    accounts: Number(r.accounts),
    firstSeen: r.firstSeen,
    lastSeen: r.lastSeen,
  }));
}
