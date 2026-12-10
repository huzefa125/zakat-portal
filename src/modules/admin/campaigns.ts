import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { isCampaignPhoto } from "@/lib/campaign-image";
import { db } from "@/lib/db";
import { campaignTotals, localized } from "@/modules/campaigns";
import { requireAdmin } from "./access";

/** Campaigns can be written by owners and staff; deleting is owners only. */

export async function listAdminCampaigns() {
  await requireAdmin();
  const rows = await db().campaign.findMany({
    orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      imageId: true,
      goalCents: true,
      isActive: true,
      updatedAt: true,
    },
  });
  const totals = await campaignTotals(rows.map((r) => r.id));
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: localized(r.title, "en"),
    imageId: r.imageId,
    goalCents: r.goalCents,
    isActive: r.isActive,
    updatedAt: r.updatedAt,
    raisedCents: totals.get(r.id)?.raisedCents ?? 0,
    gifts: totals.get(r.id)?.gifts ?? 0,
  }));
}

export type AdminCampaignRow = Awaited<
  ReturnType<typeof listAdminCampaigns>
>[number];

const text = (value: unknown) => {
  const v = (value ?? {}) as Record<string, string | undefined>;
  return { en: v.en ?? "", ur: v.ur ?? "", ar: v.ar ?? "" };
};

/** One campaign for the edit form, with its giving so far. */
export async function getAdminCampaign(id: string) {
  await requireAdmin();
  const row = await db().campaign.findUnique({ where: { id } });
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
    .refine((v) => v === "" || isCampaignPhoto(v), "Pick one of the photos."),
  isActive: z.boolean(),
});

export type CampaignFieldErrors = Partial<
  Record<keyof z.infer<typeof campaignInput>, string>
>;

export type SaveCampaignResult =
  | { ok: true; id: string }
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
  };
}

/** Creates (id null) or updates a campaign. */
export async function saveCampaign(
  id: string | null,
  raw: ReturnType<typeof campaignFromForm>,
): Promise<SaveCampaignResult> {
  await requireAdmin();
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
  };
  if (data.goalCents === 0) {
    return { ok: false, errors: { goal: "A goal must be more than $0." } };
  }

  try {
    const row = id
      ? await db().campaign.update({
          where: { id },
          data,
          select: { id: true },
        })
      : await db().campaign.create({ data, select: { id: true } });
    return { ok: true, id: row.id };
  } catch (error) {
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

/** Shows or hides a campaign on the site. */
export async function setCampaignActive(id: string, isActive: boolean) {
  await requireAdmin();
  await db().campaign.update({ where: { id }, data: { isActive } });
}

/**
 * Deletes a campaign with no donations. One with donations is kept for the
 * records: unpublish it instead.
 */
export async function deleteCampaign(id: string) {
  await requireAdmin(["OWNER"]);
  const gifts = await db().donation.count({ where: { campaignId: id } });
  if (gifts)
    return {
      ok: false as const,
      message: "This campaign has donations, so it can only be unpublished.",
    };
  await db().campaign.delete({ where: { id } });
  return { ok: true as const };
}
