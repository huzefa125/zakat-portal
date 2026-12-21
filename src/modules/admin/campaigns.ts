import { z } from "zod";
import { isOwnImageUrl, uploadPublicImage } from "@/lib/cloudinary";
import { Prisma } from "@/generated/prisma/client";
import { isCampaignPhoto } from "@/lib/campaign-image";
import { db } from "@/lib/db";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { campaignTotals, localized } from "@/modules/campaigns";
import {
  ZAKAT_CATEGORIES,
  type ZakatCategory,
} from "@/modules/campaigns/categories";
import { notifyOrg } from "@/modules/orgs/notify";
import { isOwnOrganization, OWN_ORGANIZATION, requireAdmin } from "./access";

/** Reading needs campaigns.view; every change needs campaigns.manage. */

export const CAMPAIGN_SORTS = ["updated", "title", "raised", "gifts"] as const;
export const CAMPAIGN_STATES = ["live", "review", "changes", "hidden"] as const;
type CampaignState = (typeof CAMPAIGN_STATES)[number];

export type CampaignFilters = ListParams<(typeof CAMPAIGN_SORTS)[number]> & {
  q?: string;
  state?: CampaignState;
  category?: ZakatCategory;
  /** An organization id, or "platform" for the site's own campaigns. */
  org?: string;
};

/** Reads the campaigns list's filters, sort and page from the URL. */
export function parseCampaignFilters(
  raw: Record<string, string | string[] | undefined>,
): CampaignFilters {
  const one = (key: string) => {
    const v = raw[key];
    const value = (Array.isArray(v) ? v[0] : v)?.trim();
    return value && value !== "all" ? value : undefined;
  };
  const state = one("state");
  const category = one("category");
  const org = one("org");
  return {
    q: one("q")?.slice(0, 120),
    state: CAMPAIGN_STATES.find((s) => s === state),
    category: ZAKAT_CATEGORIES.find((c) => c === category),
    org: org && /^[\w-]{1,40}$/.test(org) ? org : undefined,
    ...parseListParams(raw, CAMPAIGN_SORTS, { sort: "updated", dir: "desc" }),
  };
}

const stateOf = (c: { isActive: boolean; review: string }): CampaignState =>
  c.isActive
    ? "live"
    : c.review === "PENDING"
      ? "review"
      : c.review === "CHANGES"
        ? "changes"
        : "hidden";

/**
 * Campaigns matching the filters, one page in the chosen order. Raised
 * money comes from donations, so sorting happens after totals are added;
 * campaigns number in the hundreds at most.
 */
export async function listAdminCampaigns(filters: CampaignFilters) {
  await requireAdmin("campaigns.view");
  const rows = await db().campaign.findMany({
    where: {
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.org === "platform"
        ? { organizationId: null }
        : filters.org
          ? { organizationId: filters.org }
          : {}),
    },
    select: {
      id: true,
      slug: true,
      title: true,
      imageId: true,
      goalCents: true,
      isActive: true,
      updatedAt: true,
      review: true,
      category: true,
      organization: { select: { id: true, name: true } },
    },
  });
  const totals = await campaignTotals(rows.map((r) => r.id));
  const q = filters.q?.toLowerCase();
  const all = rows
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      title: localized(r.title, "en"),
      // Every language's title, for the search.
      search: [
        r.slug,
        r.organization?.name ?? "",
        ...Object.values((r.title ?? {}) as Record<string, string>),
      ]
        .join("\n")
        .toLowerCase(),
      imageId: r.imageId,
      goalCents: r.goalCents,
      isActive: r.isActive,
      updatedAt: r.updatedAt,
      review: r.review,
      state: stateOf(r),
      category: r.category,
      organization: r.organization,
      raisedCents: totals.get(r.id)?.raisedCents ?? 0,
      gifts: totals.get(r.id)?.gifts ?? 0,
    }))
    .filter((c) => !q || c.search.includes(q));

  // Counts per state before the state filter, for the tabs.
  const counts = Object.fromEntries(
    CAMPAIGN_STATES.map((s) => [s, all.filter((c) => c.state === s).length]),
  ) as Record<CampaignState, number>;
  const matching = filters.state
    ? all.filter((c) => c.state === filters.state)
    : all;

  const sign = filters.dir === "asc" ? 1 : -1;
  const value = (c: (typeof all)[number]) =>
    filters.sort === "title"
      ? c.title.toLowerCase()
      : filters.sort === "raised"
        ? c.raisedCents
        : filters.sort === "gifts"
          ? c.gifts
          : c.updatedAt.getTime();
  matching.sort((a, b) => {
    const x = value(a);
    const y = value(b);
    return sign * (x < y ? -1 : x > y ? 1 : 0);
  });

  const { skip, take } = pageWindow(filters);
  return {
    rows: matching.slice(skip, skip + take),
    total: matching.length,
    pageCount: pageCountFor(matching.length, filters.size),
    counts,
    all: all.length,
  };
}

export type AdminCampaignRow = Awaited<
  ReturnType<typeof listAdminCampaigns>
>["rows"][number];

const text = (value: unknown) => {
  const v = (value ?? {}) as Record<string, string | undefined>;
  return { en: v.en ?? "", ur: v.ur ?? "", ar: v.ar ?? "" };
};

/** One campaign for the edit form, with its giving so far. */
export async function getAdminCampaign(id: string) {
  await requireAdmin("campaigns.view");
  const row = await db().campaign.findUnique({
    where: { id },
    include: {
      organization: { select: { id: true, name: true, status: true } },
    },
  });
  if (!row) return null;
  const [totals, donors, allGifts] = await Promise.all([
    campaignTotals([id]),
    db().$queryRaw<[{ count: bigint }]>`
      SELECT COUNT(DISTINCT "donorId") AS count
      FROM "Donation" WHERE "campaignId" = ${id} AND status = 'PAID'
    `,
    db().donation.count({ where: { campaignId: id } }),
  ]);
  return {
    id: row.id,
    slug: row.slug,
    title: text(row.title),
    description: text(row.description),
    imageId: row.imageId,
    goalCents: row.goalCents,
    isActive: row.isActive,
    organizationId: row.organizationId,
    organization: row.organization,
    review: row.review,
    reviewNote: row.reviewNote,
    category: row.category,
    typeId: row.typeId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    raisedCents: totals.get(id)?.raisedCents ?? 0,
    gifts: totals.get(id)?.gifts ?? 0,
    donors: Number(donors[0].count),
    /** Any donation at all, paid or not: such a campaign cannot be deleted. */
    hasDonations: allGifts > 0,
  };
}

export type AdminCampaign = NonNullable<
  Awaited<ReturnType<typeof getAdminCampaign>>
>;

const optional = (max: number) => z.string().trim().max(max).default("");

export const campaignInput = z.object({
  titleEn: z
    .string()
    .trim()
    .min(3, "Give the campaign an English title.")
    .max(120, "Keep the title under 120 characters."),
  titleUr: optional(120),
  titleAr: optional(120),
  descriptionEn: z
    .string()
    .trim()
    .min(10, "Write a short English description.")
    .max(2000, "Keep the description under 2,000 characters."),
  descriptionUr: optional(2000),
  descriptionAr: optional(2000),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "The web address needs at least 3 characters.")
    .max(60, "Keep the web address under 60 characters.")
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      "Use lower-case letters, numbers and single dashes only.",
    ),
  goal: z
    .string()
    .trim()
    .default("")
    .refine(
      (v) => v === "" || /^\d{1,8}(\.\d{1,2})?$/.test(v.replace(/,/g, "")),
      "Enter the goal in dollars, like 25000.",
    ),
  imageId: z
    .string()
    .default("")
    .refine(
      (v) => v === "" || isCampaignPhoto(v) || isOwnImageUrl(v),
      "Pick one of the photos, or upload your own.",
    ),
  isActive: z.boolean(),
  category: z.enum(ZAKAT_CATEGORIES, {
    error: "Choose the zakat category this campaign is for.",
  }),
  /** Empty: the platform's own campaign. */
  organizationId: z.string().default(""),
  /** Empty: no type. */
  typeId: z.string().default(""),
});

export type CampaignFieldErrors = Partial<
  Record<keyof z.infer<typeof campaignInput>, string>
>;

export type SaveCampaignResult =
  | {
      ok: true;
      id: string;
      /** For the audit log, when the campaign changed organization. */
      moved?: { from: string | null; to: string | null };
    }
  | { ok: false; errors: CampaignFieldErrors; message?: string };

/** Reads the form fields into the shape campaignInput checks. */
export function campaignFromForm(form: FormData) {
  const get = (key: string) => {
    const v = form.get(key);
    return typeof v === "string" ? v : undefined;
  };
  return {
    titleEn: get("titleEn"),
    titleUr: get("titleUr"),
    titleAr: get("titleAr"),
    descriptionEn: get("descriptionEn"),
    descriptionUr: get("descriptionUr"),
    descriptionAr: get("descriptionAr"),
    slug: get("slug"),
    goal: get("goal"),
    imageId: get("imageId"),
    isActive: form.get("isActive") === "on",
    category: get("category"),
    organizationId: get("organizationId"),
    typeId: get("typeId"),
  };
}

/**
 * Tells an organization when staff put its campaign live or take it down.
 * Platform campaigns (no organization) send nothing.
 */
async function tellOrgIfLiveChanged(
  before: { isActive: boolean; organizationId: string | null; title: unknown },
  isActive: boolean,
) {
  if (!before.organizationId || before.isActive === isActive) return;
  const title = localized(before.title, "en");
  await notifyOrg(
    before.organizationId,
    isActive ? "Your campaign is live" : "Your campaign is no longer live",
    isActive
      ? `"${title}" is approved and now taking donations.`
      : `"${title}" has been taken off the site by our team and is not taking donations. Reply to this email if you have questions.`,
  );
}

/** Creates (id null) or updates a campaign. */
export async function saveCampaign(
  id: string | null,
  raw: ReturnType<typeof campaignFromForm>,
): Promise<SaveCampaignResult> {
  const admin = await requireAdmin("campaigns.manage");
  const parsed = campaignInput.safeParse(raw);
  if (!parsed.success) {
    const errors: CampaignFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof CampaignFieldErrors;
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const input = parsed.data;
  const goal = input.goal.replace(/,/g, "");
  const data = {
    slug: input.slug,
    title: { en: input.titleEn, ur: input.titleUr, ar: input.titleAr },
    description: {
      en: input.descriptionEn,
      ur: input.descriptionUr,
      ar: input.descriptionAr,
    },
    goalCents: goal ? Math.round(Number(goal) * 100) : null,
    imageId: input.imageId || null,
    isActive: input.isActive,
    category: input.category,
  };
  if (data.goalCents === 0) {
    return { ok: false, errors: { goal: "A goal must be more than $0." } };
  }
  // Money goes to the organization named here, so only an approved one,
  // or the one already set (it may have been suspended since).
  const current = id
    ? await db().campaign.findUnique({
        where: { id },
        select: { organizationId: true, isActive: true, title: true },
      })
    : null;
  const organizationId = input.organizationId || null;
  // Past gifts count for whoever the campaign belongs to now, so moving it
  // would hand them to another organization.
  const moving = current !== null && current.organizationId !== organizationId;
  const hasGifts: SaveCampaignResult = {
    ok: false,
    errors: {
      organizationId:
        "This campaign has donations, so its organization can't change.",
    },
  };
  if (moving && (await db().donation.count({ where: { campaignId: id } }))) {
    return hasGifts;
  }
  if (
    input.isActive &&
    !(current?.isActive && !moving) &&
    (await isOwnOrganization(admin, organizationId))
  ) {
    return { ok: false, errors: {}, message: OWN_ORGANIZATION };
  }
  if (organizationId) {
    const org = await db().organization.findUnique({
      where: { id: organizationId },
    });
    if (
      !org ||
      (org.status !== "APPROVED" && organizationId !== current?.organizationId)
    ) {
      return {
        ok: false,
        errors: { organizationId: "Choose an approved organization." },
      };
    }
    if (input.isActive && org.status !== "APPROVED") {
      return {
        ok: false,
        errors: {},
        message:
          "The organization is not approved, so this campaign can't be shown.",
      };
    }
  }

  // A hidden type may stay on a campaign that already has it.
  const typeId = input.typeId || null;
  if (typeId) {
    const type = await db().campaignType.findUnique({
      where: { id: typeId },
      select: { isActive: true },
    });
    const kept = id ? await db().campaign.count({ where: { id, typeId } }) : 0;
    if (!type || (!type.isActive && !kept)) {
      return { ok: false, errors: { typeId: "Choose one of the types." } };
    }
  }

  // Saved by staff, so nothing is left to review.
  const saved = {
    ...data,
    typeId,
    organizationId: input.organizationId || null,
    ...(input.isActive
      ? { review: "APPROVED" as const, reviewNote: null }
      : {}),
  };
  try {
    const row = id
      ? await db().campaign.update({
          // A gift may have started since the check above.
          where: { id, ...(moving ? { donations: { none: {} } } : {}) },
          data: saved,
          select: { id: true },
        })
      : await db().campaign.create({ data: saved, select: { id: true } });
    if (current && current.organizationId === saved.organizationId) {
      await tellOrgIfLiveChanged(current, saved.isActive);
    }
    return {
      ok: true,
      id: row.id,
      ...(moving
        ? { moved: { from: current.organizationId, to: organizationId } }
        : {}),
    };
  } catch (error) {
    if (
      moving &&
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return hasGifts;
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        errors: { slug: "Another campaign already uses this web address." },
      };
    }
    throw error;
  }
}

/**
 * Shows or hides a campaign on the site. Showing an organization's request
 * also approves it, so that needs `seenAt`, the `updatedAt` of the version in
 * the admin's list. Returns whether anything was changed.
 */
export async function setCampaignActive(
  id: string,
  isActive: boolean,
  seenAt?: Date,
) {
  const admin = await requireAdmin("campaigns.manage");
  const row = await db().campaign.findUnique({
    where: { id },
    select: {
      isActive: true,
      organizationId: true,
      title: true,
      review: true,
      organization: { select: { status: true } },
    },
  });
  if (!row) return false;
  if (isActive && row.organization && row.organization.status !== "APPROVED")
    return false;
  if (isActive && (await isOwnOrganization(admin, row.organizationId)))
    return false;
  if (isActive && row.review !== "APPROVED" && !seenAt) return false;
  const { count } = await db().campaign.updateMany({
    where: {
      id,
      ...(isActive && row.review !== "APPROVED" ? { updatedAt: seenAt } : {}),
    },
    data: isActive
      ? { isActive, review: "APPROVED", reviewNote: null }
      : { isActive },
  });
  if (!count) return false;
  await tellOrgIfLiveChanged(row, isActive);
  return true;
}

/**
 * Deletes a campaign with no donations. One with donations is kept for the
 * records: unpublish it instead.
 */
export async function deleteCampaign(id: string) {
  await requireAdmin("campaigns.manage");
  const gifts = await db().donation.count({ where: { campaignId: id } });
  if (gifts)
    return {
      ok: false as const,
      message: "This campaign has donations, so it can only be unpublished.",
    };
  const row = await db().campaign.delete({
    where: { id },
    select: { title: true, organizationId: true, review: true },
  });
  if (row.organizationId) {
    const title = localized(row.title, "en");
    await notifyOrg(
      row.organizationId,
      row.review === "PENDING"
        ? "Your campaign request was not approved"
        : "Your campaign was removed",
      row.review === "PENDING"
        ? `"${title}" was not approved and has been removed. You can send a new request from your portal.`
        : `"${title}" has been removed by our team. Reply to this email if you have questions.`,
    );
  }
  return { ok: true as const };
}

/** Uploads a campaign photo; returns its URL to put in `imageId`. */
export async function uploadCampaignPhoto(file: File) {
  await requireAdmin("campaigns.manage");
  return uploadPublicImage(file, "campaigns");
}
