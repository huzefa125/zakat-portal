import { randomBytes } from "node:crypto";
import { isOwnImageUrl, uploadPublicImage } from "@/lib/cloudinary";
import { z } from "zod";
import { isCampaignPhoto } from "@/lib/campaign-image";
import { db } from "@/lib/db";
import { allow } from "@/lib/rate-limit";
import {
  pageCountFor,
  pageWindow,
  parseListParams,
  type ListParams,
} from "@/lib/list-params";
import { campaignTotals, localized } from "@/modules/campaigns";
import { ZAKAT_CATEGORIES } from "@/modules/campaigns/categories";
import { isPickableType } from "@/modules/campaigns/types";
import { requireOrgMember } from "./access";
import { notifyAdmins } from "./notify";

/**
 * Campaigns an organization asks for. Each request waits for an admin, who
 * approves it (it goes live) or sends it back with a note.
 */

export const ORG_CAMPAIGN_SORTS = [
  "updated",
  "title",
  "raised",
  "goal",
] as const;

export type OrgCampaignFilters = ListParams<
  (typeof ORG_CAMPAIGN_SORTS)[number]
> & { q?: string };

/** Reads the campaigns list's search, sort and page from the URL. */
export function parseOrgCampaignFilters(
  raw: Record<string, string | string[] | undefined>,
): OrgCampaignFilters {
  const v = raw.q;
  const q = (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 120);
  return {
    q: q || undefined,
    ...parseListParams(raw, ORG_CAMPAIGN_SORTS, {
      sort: "updated",
      dir: "desc",
    }),
  };
}

/** The organization's campaigns, sorted after totals are added. */
export async function listOrgCampaigns(filters: OrgCampaignFilters) {
  const user = await requireOrgMember();
  const rows = await db().campaign.findMany({
    where: { organizationId: user.organizationId },
  });
  const totals = await campaignTotals(rows.map((r) => r.id));
  const q = filters.q?.toLowerCase();
  const all = rows
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      title: localized(r.title, "en"),
      goalCents: r.goalCents,
      isActive: r.isActive,
      review: r.review,
      reviewNote: r.reviewNote,
      category: r.category,
      updatedAt: r.updatedAt,
      raisedCents: totals.get(r.id)?.raisedCents ?? 0,
      gifts: totals.get(r.id)?.gifts ?? 0,
    }))
    .filter((c) => !q || c.title.toLowerCase().includes(q));
  const sign = filters.dir === "asc" ? 1 : -1;
  const value = (c: (typeof all)[number]) =>
    filters.sort === "title"
      ? c.title.toLowerCase()
      : filters.sort === "raised"
        ? c.raisedCents
        : filters.sort === "goal"
          ? (c.goalCents ?? 0)
          : c.updatedAt.getTime();
  all.sort((a, b) => {
    const x = value(a);
    const y = value(b);
    return sign * (x < y ? -1 : x > y ? 1 : 0);
  });
  const { skip, take } = pageWindow(filters);
  return {
    rows: all.slice(skip, skip + take),
    total: all.length,
    pageCount: pageCountFor(all.length, filters.size),
  };
}

export async function getOrgCampaign(id: string) {
  const user = await requireOrgMember();
  const row = await db().campaign.findFirst({
    where: { id, organizationId: user.organizationId },
  });
  if (!row) return null;
  return {
    id: row.id,
    title: localized(row.title, "en"),
    story: localized(row.description, "en"),
    goalCents: row.goalCents,
    imageId: row.imageId,
    isActive: row.isActive,
    review: row.review,
    reviewNote: row.reviewNote,
    category: row.category,
    typeId: row.typeId,
    /** Approved campaigns are changed by our team, on request. */
    editable: row.review !== "APPROVED",
  };
}

export type OrgCampaign = NonNullable<
  Awaited<ReturnType<typeof getOrgCampaign>>
>;

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Give the campaign a title.")
    .max(120, "Keep the title under 120 characters."),
  story: z
    .string()
    .trim()
    .min(30, "Tell donors what the money is for (at least 30 characters).")
    .max(2000, "Keep the story under 2,000 characters."),
  goal: z
    .string()
    .trim()
    .refine(
      (v) =>
        /^\d{1,8}(\.\d{1,2})?$/.test(v.replace(/,/g, "")) &&
        Number(v.replace(/,/g, "")) > 0,
      "Enter the goal in dollars, like 25000.",
    ),
  imageId: z
    .string()
    .default("")
    .refine(
      (v) => v === "" || isCampaignPhoto(v) || isOwnImageUrl(v),
      "Pick one of the photos, or upload your own.",
    ),
  category: z.enum(ZAKAT_CATEGORIES, {
    error: "Choose the zakat category this campaign is for.",
  }),
  typeId: z.string().trim().min(1, "Choose the type of campaign."),
});

export type OrgCampaignInput = z.input<typeof schema>;
export type OrgCampaignErrors = Partial<Record<keyof OrgCampaignInput, string>>;
export type SaveOrgCampaignResult =
  | { ok: true; id: string }
  | { ok: false; errors?: OrgCampaignErrors; message?: string };

export function orgCampaignFromForm(form: FormData): OrgCampaignInput {
  const get = (k: string) => String(form.get(k) ?? "");
  return {
    title: get("title"),
    story: get("story"),
    goal: get("goal"),
    imageId: get("imageId"),
    category: get("category") as OrgCampaignInput["category"],
    typeId: get("typeId"),
  };
}

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50) || "campaign";

/** Creates (id null) or updates a request, and sends it for review. */
export async function saveOrgCampaign(
  id: string | null,
  raw: OrgCampaignInput,
): Promise<SaveOrgCampaignResult> {
  const user = await requireOrgMember(["OWNER"]);
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
  });
  if (org.status !== "APPROVED") {
    return {
      ok: false,
      message: "Campaigns can be requested once your organization is approved.",
    };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const errors: OrgCampaignErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof OrgCampaignErrors;
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const v = parsed.data;
  if (!(await isPickableType(v.typeId))) {
    return { ok: false, errors: { typeId: "Choose the type of campaign." } };
  }
  const data = {
    title: { en: v.title },
    description: { en: v.story },
    goalCents: Math.round(Number(v.goal.replace(/,/g, "")) * 100),
    imageId: v.imageId || null,
    category: v.category,
    typeId: v.typeId,
    review: "PENDING" as const,
    reviewNote: null,
  };

  let campaignId: string;
  if (id) {
    const existing = await db().campaign.findFirst({
      where: { id, organizationId: org.id },
    });
    if (!existing) return { ok: false, message: "Campaign not found." };
    // Checked in the update itself: an admin may approve it at this moment,
    // and what went live must stay what they read.
    const { count } = await db().campaign.updateMany({
      where: { id, organizationId: org.id, review: { not: "APPROVED" } },
      data: { ...data, isActive: false },
    });
    if (!count) {
      return {
        ok: false,
        message: "This campaign is approved. Contact us to change it.",
      };
    }
    campaignId = id;
  } else {
    const row = await db().campaign.create({
      data: {
        ...data,
        // Kept short and unique; staff can change it before approving.
        slug: `${slugify(v.title)}-${randomBytes(3).toString("hex")}`,
        isActive: false,
        organizationId: org.id,
      },
    });
    campaignId = row.id;
  }
  await notifyAdmins(
    `Campaign to review: ${v.title}`,
    `${org.name} sent the campaign "${v.title}" for review.`,
  );
  return { ok: true, id: campaignId };
}

/** Uploads a photo for a campaign request; returns its URL for `imageId`. */
export async function uploadOrgCampaignPhoto(file: File) {
  const user = await requireOrgMember(["OWNER"]);
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
    select: { id: true, status: true },
  });
  if (org.status !== "APPROVED")
    return { error: "Photos can be added once your organization is approved." };
  if (!(await allow("orgUpload", org.id)))
    return { error: "Too many uploads. Try again in an hour." };
  return uploadPublicImage(file, `orgs/${org.id}/campaigns`);
}
