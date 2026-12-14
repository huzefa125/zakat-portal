import { z } from "zod";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "./access";

/** Kinds of campaign ("Help a child"): listed, added and edited by admins. */

export async function listCampaignTypes() {
  await requireAdmin("campaigns.view");
  const rows = await db().campaignType.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { _count: { select: { campaigns: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    name: r.name as Record<string, string | undefined>,
    sortOrder: r.sortOrder,
    isActive: r.isActive,
    campaigns: r._count.campaigns,
  }));
}

export type AdminCampaignType = Awaited<
  ReturnType<typeof listCampaignTypes>
>[number];

export async function getCampaignType(id: string) {
  await requireAdmin("campaigns.view");
  const row = await db().campaignType.findUnique({
    where: { id },
    include: { _count: { select: { campaigns: true } } },
  });
  if (!row) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name as Record<string, string | undefined>,
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    campaigns: row._count.campaigns,
  };
}

/** For the campaign forms: shown types, plus the one already chosen. */
export async function campaignTypeChoices(current?: string | null) {
  const rows = await db().campaignType.findMany({
    where: current
      ? { OR: [{ isActive: true }, { id: current }] }
      : { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, name: true },
  });
  return rows.map((r) => ({
    id: r.id,
    name: (r.name as Record<string, string>).en ?? "",
  }));
}

const optional = z.string().trim().max(60).default("");
const typeInput = z.object({
  nameEn: z
    .string()
    .trim()
    .min(2, "Give the type an English name.")
    .max(60, "Keep the name under 60 characters."),
  nameUr: optional,
  nameAr: optional,
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .max(60)
    .refine(
      (v) => v === "" || /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v),
      "Use lower-case letters, numbers and dashes, like help-a-child.",
    )
    .default(""),
  sortOrder: z.coerce
    .number({ error: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(0)
    .max(9999)
    .default(0),
});

export type CampaignTypeErrors = Partial<
  Record<keyof z.input<typeof typeInput>, string>
>;
export type SaveCampaignTypeResult =
  { ok: true; id: string } | { ok: false; errors: CampaignTypeErrors };

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "type";

/** Creates (id null) or updates a type from the form. */
export async function saveCampaignType(
  id: string | null,
  form: FormData,
): Promise<SaveCampaignTypeResult> {
  await requireAdmin("campaigns.manage");
  const get = (k: string) => String(form.get(k) ?? "");
  const parsed = typeInput.safeParse({
    nameEn: get("nameEn"),
    nameUr: get("nameUr"),
    nameAr: get("nameAr"),
    slug: get("slug"),
    sortOrder: get("sortOrder") || "0",
  });
  if (!parsed.success) {
    const errors: CampaignTypeErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof CampaignTypeErrors;
      errors[key] ??= issue.message;
    }
    return { ok: false, errors };
  }
  const v = parsed.data;
  const data = {
    name: {
      en: v.nameEn,
      ...(v.nameUr ? { ur: v.nameUr } : {}),
      ...(v.nameAr ? { ar: v.nameAr } : {}),
    },
    slug: v.slug || slugify(v.nameEn),
    sortOrder: v.sortOrder,
  };
  try {
    const row = id
      ? await db().campaignType.update({
          where: { id },
          data,
          select: { id: true },
        })
      : await db().campaignType.create({ data, select: { id: true } });
    return { ok: true, id: row.id };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        ok: false,
        errors: { slug: "Another type already uses this link name." },
      };
    }
    throw error;
  }
}

/** Shows or hides a type. Its campaigns keep it either way. */
export async function setCampaignTypeActive(id: string, isActive: boolean) {
  await requireAdmin("campaigns.manage");
  await db().campaignType.update({ where: { id }, data: { isActive } });
}

/** Deletes a type no campaign uses. Returns an error message, or null. */
export async function deleteCampaignType(id: string) {
  await requireAdmin("campaigns.manage");
  const used = await db().campaign.count({ where: { typeId: id } });
  if (used)
    return `${used} campaign${used === 1 ? " uses" : "s use"} this type. Hide it instead, or move them to another type first.`;
  await db().campaignType.delete({ where: { id } });
  return null;
}
