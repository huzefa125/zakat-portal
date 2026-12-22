import type { OrgStatus, Prisma } from "@/generated/prisma/client";
import { privateDownloadUrl } from "@/lib/cloudinary";
import { db } from "@/lib/db";
import { enqueueDocumentCheck } from "@/lib/queue";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { open } from "@/lib/secret-box";
import {
  can,
  isOwnOrganization,
  OWN_ORGANIZATION,
  requireAdmin,
} from "@/modules/admin";
import { localized } from "@/modules/campaigns";
import { extractedSchema } from "./document-flags";
import { reviewFiles } from "./document-review";
import { notifyOrg } from "./notify";
import { requiredDocuments } from "./rules";

export const ORG_SORTS = ["status", "name", "sent", "campaigns"] as const;
const ORG_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "NEEDS_INFO",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
] as const satisfies readonly OrgStatus[];

export type OrgFilters = ListParams<(typeof ORG_SORTS)[number]> & {
  q?: string;
  status?: OrgStatus;
  country?: string;
};

/** Reads the organizations list's filters, sort and page from the URL. */
export function parseOrgFilters(
  raw: Record<string, string | string[] | undefined>,
): OrgFilters {
  const one = (key: string) => {
    const v = raw[key];
    return (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  };
  const status = one("status");
  const country = one("country");
  return {
    q: one("q")?.slice(0, 120),
    status: ORG_STATUSES.find((s) => s === status),
    country: country && /^[A-Z]{2}$/.test(country) ? country : undefined,
    // Status order puts "sent for review" and "needs info" first.
    ...parseListParams(raw, ORG_SORTS, { sort: "status", dir: "asc" }),
  };
}

/** Admin list of organizations, those needing action first by default. */
export async function listOrganizations(filters: OrgFilters) {
  await requireAdmin("organizations.view");
  const where: Prisma.OrganizationWhereInput = {
    // Drafts are unfinished sign-ups: shown only when asked for.
    status: filters.status ?? { not: "DRAFT" },
    ...(filters.country ? { country: filters.country } : {}),
    ...(filters.q
      ? {
          OR: [
            { name: { contains: filters.q, mode: "insensitive" } },
            { email: { contains: filters.q, mode: "insensitive" } },
            { registrationNumber: { contains: filters.q } },
          ],
        }
      : {}),
  };
  const { sort, dir } = filters;
  const orderBy: Prisma.OrganizationOrderByWithRelationInput[] =
    sort === "name"
      ? [{ name: dir }]
      : sort === "sent"
        ? [{ submittedAt: { sort: dir, nulls: "last" } }, { createdAt: dir }]
        : sort === "campaigns"
          ? [{ campaigns: { _count: dir } }, { name: "asc" }]
          : [
              { status: dir },
              { submittedAt: { sort: "desc", nulls: "last" } },
              { createdAt: "desc" },
            ];
  const [rows, total, byStatus] = await Promise.all([
    db().organization.findMany({
      where,
      orderBy,
      ...pageWindow(filters),
      include: { _count: { select: { campaigns: true } } },
    }),
    db().organization.count({ where }),
    db().organization.groupBy({ by: ["status"], _count: true }),
  ]);
  return {
    rows,
    total,
    pageCount: pageCountFor(total, filters.size),
    /** How many organizations have each status, for the filter tabs. */
    counts: Object.fromEntries(
      byStatus.map((r) => [r.status, r._count]),
    ) as Partial<Record<OrgStatus, number>>,
  };
}

function link(fileId: string) {
  try {
    return privateDownloadUrl(fileId);
  } catch (error) {
    console.error("Document links unavailable", error);
    return null;
  }
}

/** Everything an admin needs to review one organization. */
export async function organizationDetail(id: string) {
  const admin = await requireAdmin("organizations.view");
  const org = await db().organization.findUnique({
    where: { id },
    include: {
      people: { orderBy: { createdAt: "asc" } },
      documents: { orderBy: { uploadedAt: "asc" } },
      members: { include: { user: { select: { name: true, email: true } } } },
      campaigns: { orderBy: { updatedAt: "desc" } },
    },
  });
  if (!org) return null;
  const have = new Set(org.documents.map((d) => d.kind));
  const raised = await db().donation.aggregate({
    where: { campaign: { organizationId: org.id }, status: "PAID" },
    _sum: { amountCents: true },
    _count: true,
  });
  const { bankAccountEnc, ...rest } = org;
  const files = await reviewFiles(org);
  return {
    ...rest,
    raisedCents: raised._sum.amountCents ?? 0,
    giftCount: raised._count,
    /** The full number for those who can decide; others see the last four digits. */
    bankAccountNumber:
      can(admin, "organizations.manage") && bankAccountEnc
        ? readBankNumber(bankAccountEnc)
        : null,
    people: org.people.map((p) => ({
      ...p,
      url: link(p.idFileId),
      /** Other organizations that uploaded the same ID document. */
      usedByOthers: files.people.get(p.id) ?? [],
    })),
    documents: org.documents.map((d) => {
      const read = extractedSchema.safeParse(d.extracted);
      return {
        ...d,
        url: link(d.fileId),
        flags: files.documents.get(d.id) ?? [],
        read: d.checkStatus === "DONE" && read.success ? read.data : null,
      };
    }),
    missingDocuments: requiredDocuments(org.country).filter(
      (k) => !have.has(k),
    ),
    campaigns: org.campaigns.map((c) => ({
      id: c.id,
      title: localized(c.title, "en"),
      review: c.review,
      isActive: c.isActive,
    })),
  };
}

function readBankNumber(sealed: string) {
  try {
    return open(sealed);
  } catch (error) {
    console.error("Bank number could not be read", error);
    return null;
  }
}

const CHANGED = "This was changed after you opened it. Check it again.";

/** When the version on the reviewer's screen was saved, from the form. */
const seen = (value: string) => {
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? null : at;
};

/**
 * Approves an application (or reinstates a suspended organization). `seenAt`
 * is the `updatedAt` of the version the admin read; a newer one is refused.
 */
export async function approveOrganization(id: string, seenAt: string) {
  const admin = await requireAdmin("organizations.manage");
  const org = await db().organization.findUniqueOrThrow({ where: { id } });
  if (org.status !== "SUBMITTED" && org.status !== "SUSPENDED") {
    return "Only submitted or suspended organizations can be approved.";
  }
  if (await isOwnOrganization(admin, id)) return OWN_ORGANIZATION;
  const updatedAt = seen(seenAt);
  if (!updatedAt) return CHANGED;
  const { count } = await db().organization.updateMany({
    where: { id, status: org.status, updatedAt },
    data: { status: "APPROVED", reviewNote: null, reviewedAt: new Date() },
  });
  if (!count) return CHANGED;
  await notifyOrg(
    id,
    "Your organization is approved",
    "Your organization is approved. You can now request campaigns from your portal.",
  );
  return null;
}

async function decide(
  id: string,
  from: OrgStatus[],
  to: OrgStatus,
  note: string,
  subject: string,
) {
  await requireAdmin("organizations.manage");
  const text = note.trim().slice(0, 2000);
  if (!text) return "Write a note for the organization.";
  const { count } = await db().organization.updateMany({
    where: { id, status: { in: from } },
    data: {
      status: to,
      reviewNote: text,
      reviewedAt: new Date(),
    },
  });
  if (!count) return "The organization's status changed. Reload the page.";
  if (to === "SUSPENDED") {
    await db().campaign.updateMany({
      where: { organizationId: id },
      data: { isActive: false },
    });
  }
  await notifyOrg(id, subject, text);
  return null;
}

/** Reads a document with AI again, for example after GEMINI_API_KEY is set. */
export async function recheckDocument(id: string) {
  await requireAdmin("organizations.manage");
  const { count } = await db().orgDocument.updateMany({
    where: { id },
    data: { checkStatus: "PENDING", checkError: null },
  });
  if (count) await enqueueDocumentCheck(id);
}

export const requestOrganizationInfo = (id: string, note: string) =>
  decide(id, ["SUBMITTED"], "NEEDS_INFO", note, "We need more information");
export const rejectOrganization = (id: string, note: string) =>
  decide(
    id,
    ["SUBMITTED", "NEEDS_INFO"],
    "REJECTED",
    note,
    "Your application was not approved",
  );
export const suspendOrganization = (id: string, note: string) =>
  decide(id, ["APPROVED"], "SUSPENDED", note, "Your organization is suspended");

/** Campaigns organizations sent for review. */
export async function campaignsToReview() {
  await requireAdmin("campaigns.view");
  const rows = await db().campaign.findMany({
    where: { review: "PENDING" },
    orderBy: { updatedAt: "asc" },
    include: { organization: { select: { id: true, name: true } } },
  });
  return rows.map((c) => ({
    id: c.id,
    title: localized(c.title, "en"),
    organization: c.organization,
    updatedAt: c.updatedAt,
  }));
}

/**
 * Approves an organization's campaign and puts it live. `seenAt` is the
 * `updatedAt` of the version the admin read. The organization can edit its
 * request until it is approved, so a newer version is refused.
 */
export async function approveCampaign(id: string, seenAt: string) {
  const admin = await requireAdmin("campaigns.manage");
  const campaign = await db().campaign.findUniqueOrThrow({
    where: { id },
    include: { organization: true },
  });
  if (campaign.organization && campaign.organization.status !== "APPROVED") {
    return "The organization is not approved, so its campaign can't go live.";
  }
  if (await isOwnOrganization(admin, campaign.organizationId))
    return OWN_ORGANIZATION;
  const updatedAt = seen(seenAt);
  if (!updatedAt) return CHANGED;
  const { count } = await db().campaign.updateMany({
    where: { id, review: "PENDING", updatedAt },
    data: { review: "APPROVED", reviewNote: null, isActive: true },
  });
  if (!count) return CHANGED;
  if (campaign.organizationId) {
    await notifyOrg(
      campaign.organizationId,
      "Your campaign is live",
      `"${localized(campaign.title, "en")}" is approved and now taking donations.`,
    );
  }
  return null;
}

export async function requestCampaignChanges(id: string, note: string) {
  await requireAdmin("campaigns.manage");
  const text = note.trim().slice(0, 2000);
  if (!text) return "Write what the organization should change.";
  const campaign = await db().campaign.update({
    where: { id },
    data: { review: "CHANGES", reviewNote: text, isActive: false },
  });
  if (campaign.organizationId) {
    await notifyOrg(
      campaign.organizationId,
      "Changes needed on your campaign",
      `"${localized(campaign.title, "en")}" needs changes before it can go live:\n\n${text}`,
    );
  }
  return null;
}

/**
 * Turns down a campaign request: the organization is told why and the
 * request is removed (it has no donations, since it was never live).
 */
export async function rejectCampaign(id: string, note: string) {
  await requireAdmin("campaigns.manage");
  const text = note.trim().slice(0, 2000);
  if (!text) return "Write why the campaign is not approved.";
  const campaign = await db().campaign.findUnique({
    where: { id },
    select: { title: true, review: true, organizationId: true },
  });
  if (!campaign) return "The campaign no longer exists.";
  if (campaign.review !== "PENDING" || !campaign.organizationId) {
    return "Only a campaign request waiting for review can be rejected.";
  }
  if (await db().donation.count({ where: { campaignId: id } })) {
    return "This campaign has donations, so it can't be removed.";
  }
  await db().campaign.delete({ where: { id } });
  await notifyOrg(
    campaign.organizationId,
    "Your campaign request was not approved",
    `"${localized(campaign.title, "en")}" was not approved:\n\n${text}\n\nYou can send a new request from your portal.`,
  );
  return null;
}

/** Counts for the admin dashboard. */
export async function orgAttention() {
  await requireAdmin();
  const [applications, campaigns, approved] = await Promise.all([
    db().organization.count({ where: { status: "SUBMITTED" } }),
    db().campaign.count({ where: { review: "PENDING" } }),
    db().organization.count({ where: { status: "APPROVED" } }),
  ]);
  return { applications, campaigns, approved };
}

/** Approved organizations, for the campaign editor's "Organization" choice. */
export async function organizationChoices() {
  await requireAdmin("campaigns.view");
  return db().organization.findMany({
    where: { status: "APPROVED" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}
