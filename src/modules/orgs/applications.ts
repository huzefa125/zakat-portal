import { createHash } from "node:crypto";
import { z } from "zod";
import type {
  OrgDocumentKind,
  OrgPersonRole,
  Prisma,
} from "@/generated/prisma/client";
import { checkFile, deletePrivate, uploadPrivate } from "@/lib/cloudinary";
import { db } from "@/lib/db";
import { enqueueDocumentCheck } from "@/lib/queue";
import { allow } from "@/lib/rate-limit";
import { seal } from "@/lib/secret-box";
import { requireOrgMember, requireOrgUser } from "./access";
import { organizationFlags } from "./document-flags";
import { reviewFiles } from "./document-review";
import { notifyAdmins } from "./notify";
import {
  countryName,
  documentChoices,
  isCountry,
  isEditable,
  requiredDocuments,
} from "./rules";

/** Starts an application for the signed-in user (one organization per login). */
export async function startOrganization(input: {
  name: string;
  country: string;
}) {
  const user = await requireOrgUser();
  if (user.organizationId) return { ok: true as const };
  // An admin with an organization could approve it themselves. The other way
  // round, setUserRole and admin:grant refuse organization logins.
  const account = await db().user.findUniqueOrThrow({
    where: { id: user.id },
    select: { isSuperAdmin: true, roleId: true },
  });
  if (account.isSuperAdmin || account.roleId) {
    return {
      ok: false as const,
      message:
        "This login has admin access, so it can't run an organization. Use another email.",
    };
  }
  const name = input.name.trim();
  if (name.length < 2 || name.length > 200) {
    return {
      ok: false as const,
      message: "Enter your organization's legal name.",
    };
  }
  if (!isCountry(input.country)) {
    return {
      ok: false as const,
      message: "Choose the country your organization is registered in.",
    };
  }
  await db().organization.create({
    data: {
      name,
      country: input.country,
      email: user.email,
      members: { create: { userId: user.id, role: "OWNER" } },
    },
  });
  return { ok: true as const };
}

/** The signed-in member's organization with its people and documents. */
export async function myApplication() {
  const user = await requireOrgMember();
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
    include: {
      people: { orderBy: { createdAt: "asc" } },
      documents: { orderBy: { uploadedAt: "asc" } },
    },
  });
  const have = new Set(org.documents.map((d) => d.kind));
  const flags = await reviewFiles(org);
  return {
    user,
    org,
    /** Problems the organization can fix itself, by document id. */
    documentFlags: Object.fromEntries(
      org.documents.map((d) => [
        d.id,
        organizationFlags(flags.documents.get(d.id) ?? []),
      ]),
    ),
    editable: isEditable(org.status),
    documentChoices: documentChoices(org.country),
    missingDocuments: requiredDocuments(org.country).filter(
      (k) => !have.has(k),
    ),
  };
}

const optionalText = (max: number) => z.string().trim().max(max).default("");

const detailsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Enter the legal name.")
      .max(200)
      .refine(
        (v) => /\p{L}.*\p{L}/u.test(v),
        "Enter the legal name in letters, as it is on your registration certificate.",
      ),
    country: z.string().refine(isCountry, "Choose a country."),
    address: z
      .string()
      .trim()
      .min(10, "Enter the full registered address.")
      .max(500),
    registrationNumber: z
      .string()
      .trim()
      .min(2, "Enter the registration number.")
      .max(100)
      .refine(
        (v) => /^[\p{L}\p{N}][\p{L}\p{N} ./()-]*$/u.test(v) && /\d/.test(v),
        "Enter the registration number as printed on the certificate, using letters, digits, spaces and / - . only.",
      ),
    fcraNumber: optionalText(50),
    charityNumber: optionalText(100),
    website: z
      .string()
      .trim()
      .max(200)
      .default("")
      .refine(
        (v) => v === "" || /^https?:\/\/\S+\.\S+/.test(v),
        "Start the website with https://",
      ),
    phone: z
      .string()
      .trim()
      .min(1, "Enter a phone number.")
      .max(30)
      .refine(
        (v) =>
          /^\+?[\d\s().-]+$/.test(v) && /^\d{7,15}$/.test(v.replace(/\D/g, "")),
        "Enter a phone number of 7 to 15 digits, such as +91 98765 43210.",
      ),
    email: z.email("Enter a valid email.").max(254),
    bankAccountName: z
      .string()
      .trim()
      .min(2, "Enter the name on the bank account.")
      .max(200),
    bankName: z.string().trim().min(2, "Enter the bank's name.").max(200),
    /** Blank keeps the saved number. Spaces and dashes are ignored. */
    bankAccountNumber: z
      .string()
      .transform((v) => v.replace(/[\s-]/g, "").toUpperCase())
      .refine(
        (v) => v === "" || /^[A-Z0-9]{4,34}$/.test(v),
        "Enter the account number (or IBAN) using letters and digits only.",
      )
      .default(""),
    bankCode: z.string().trim().min(3, "Enter the bank code.").max(40),
    bankSwift: z
      .string()
      .transform((v) => v.replace(/\s/g, "").toUpperCase())
      .refine(
        (v) => v === "" || /^[A-Z0-9]{8}([A-Z0-9]{3})?$/.test(v),
        "A SWIFT/BIC code has 8 or 11 letters and digits.",
      )
      .default(""),
  })
  .superRefine((v, ctx) => {
    if (
      v.country === "IN" &&
      !/^\d{9}$/.test(v.fcraNumber.replace(/\s/g, ""))
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["fcraNumber"],
        message: "Enter your 9-digit FCRA registration number.",
      });
    }
    if (v.country !== "IN" && v.charityNumber.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["charityNumber"],
        message: "Enter your charity or tax registration number.",
      });
    }
    if (
      v.country === "IN" &&
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(v.bankCode.toUpperCase())
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["bankCode"],
        message: "Enter the 11-character IFSC code, such as SBIN0000691.",
      });
    }
    if (v.country === "US" && !/^\d{9}$/.test(v.bankCode)) {
      ctx.addIssue({
        code: "custom",
        path: ["bankCode"],
        message: "Enter the 9-digit routing number.",
      });
    }
  });

export type DetailsInput = z.input<typeof detailsSchema>;
export type DetailsErrors = Partial<Record<keyof DetailsInput, string>>;

export function detailsFromForm(form: FormData): DetailsInput {
  const get = (k: string) => String(form.get(k) ?? "");
  return {
    name: get("name"),
    country: get("country"),
    address: get("address"),
    registrationNumber: get("registrationNumber"),
    fcraNumber: get("fcraNumber"),
    charityNumber: get("charityNumber"),
    website: get("website"),
    phone: get("phone"),
    email: get("email"),
    bankAccountName: get("bankAccountName"),
    bankName: get("bankName"),
    bankAccountNumber: get("bankAccountNumber"),
    bankCode: get("bankCode"),
    bankSwift: get("bankSwift"),
  };
}

const LOCKED = "This application can't be changed now.";
const TOO_MANY_UPLOADS = "Too many uploads. Try again in an hour.";
/** Far more than an application needs; stops a login filling the storage. */
export const MAX_DOCUMENTS = 20;
export const MAX_PEOPLE = 20;

/**
 * Runs `change` only if the application can still be edited at that moment.
 * The row is locked, so it can't be sent or approved halfway through, and two
 * uploads at once can't both slip under a limit. Returns LOCKED otherwise.
 */
async function whileEditable<T>(
  id: string,
  change: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T | typeof LOCKED> {
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${id} FOR UPDATE`;
    const { status } = await tx.organization.findUniqueOrThrow({
      where: { id },
      select: { status: true },
    });
    return isEditable(status) ? change(tx) : LOCKED;
  });
}

/** Saves the application details while it can still be changed. */
export async function saveDetails(raw: DetailsInput) {
  const user = await requireOrgMember(["OWNER"]);
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
  });
  if (!isEditable(org.status))
    return {
      ok: false as const,
      message: LOCKED,
    };
  const parsed = detailsSchema.safeParse(raw);
  if (!parsed.success) {
    const errors: DetailsErrors = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] as keyof DetailsErrors;
      errors[key] ??= issue.message;
    }
    return { ok: false as const, errors };
  }
  const v = parsed.data;
  if (!v.bankAccountNumber && !org.bankAccountEnc) {
    return {
      ok: false as const,
      errors: { bankAccountNumber: "Enter the account number." },
    };
  }
  const data = {
    name: v.name,
    country: v.country,
    address: v.address,
    registrationNumber: v.registrationNumber,
    fcraNumber: v.country === "IN" ? v.fcraNumber.replace(/\s/g, "") : null,
    charityNumber: v.country === "IN" ? null : v.charityNumber,
    website: v.website || null,
    phone: v.phone,
    email: v.email.toLowerCase(),
    bankAccountName: v.bankAccountName,
    bankName: v.bankName,
    bankCode: v.bankCode.toUpperCase(),
    bankSwift: v.bankSwift || null,
    ...(v.bankAccountNumber
      ? {
          bankAccountEnc: seal(v.bankAccountNumber),
          bankAccountLast4: v.bankAccountNumber.slice(-4),
        }
      : {}),
  };
  const refused = await whileEditable(org.id, async (tx) => {
    await tx.organization.update({ where: { id: org.id }, data });
    return null;
  });
  if (refused) return { ok: false as const, message: refused };
  return { ok: true as const };
}

async function editableOrg() {
  const user = await requireOrgMember(["OWNER"]);
  const org = await db().organization.findUniqueOrThrow({
    where: { id: user.organizationId },
  });
  return isEditable(org.status) ? org : null;
}

/** SHA-256 of a file, to spot the same file used by another organization. */
async function fingerprint(file: File) {
  return createHash("sha256")
    .update(new Uint8Array(await file.arrayBuffer()))
    .digest("hex");
}

const cleanName = (name: string) =>
  name.replace(/[^\w .()-]/g, "_").slice(0, 120) || "file";

/** Uploads one document privately. Returns an error message or null. */
export async function addDocument(kind: string, file: File) {
  const org = await editableOrg();
  if (!org) return LOCKED;
  if (!documentChoices(org.country).includes(kind as OrgDocumentKind))
    return "Choose the document type.";
  const problem = async (tx: Prisma.TransactionClient) => {
    const where = { organizationId: org.id };
    // One of each kind; only "other" documents can be added more than once.
    if (
      kind !== "OTHER" &&
      (await tx.orgDocument.count({
        where: { ...where, kind: kind as OrgDocumentKind },
      }))
    )
      return "This document is already uploaded. Remove it first to replace it.";
    if ((await tx.orgDocument.count({ where })) >= MAX_DOCUMENTS)
      return `You can upload ${MAX_DOCUMENTS} documents at most.`;
    return null;
  };
  const early = await problem(db());
  if (early) return early;
  const checked = await checkFile(file);
  if ("error" in checked) return checked.error;
  if (!(await allow("orgUpload", org.id))) return TOO_MANY_UPLOADS;
  const sha256 = await fingerprint(file);
  const fileId = await uploadPrivate(
    file,
    `orgs/${org.id}/documents`,
    checked.ext,
  );
  return keepUpload(org.id, fileId, async (tx) => {
    // Checked again: the upload took a while.
    const late = await problem(tx);
    if (late) return late;
    const doc = await tx.orgDocument.create({
      data: {
        organizationId: org.id,
        kind: kind as OrgDocumentKind,
        fileId,
        fileName: cleanName(file.name),
        sha256,
      },
    });
    await enqueueDocumentCheck(doc.id, tx);
    return null;
  });
}

/** Saves an uploaded file's record, or deletes the file if it isn't saved. */
async function keepUpload(
  organizationId: string,
  fileId: string,
  save: (tx: Prisma.TransactionClient) => Promise<string | null>,
) {
  let saved = false;
  try {
    const error = await whileEditable(organizationId, save);
    saved = error === null;
    return error;
  } finally {
    if (!saved) await deletePrivate(fileId);
  }
}

export async function removeDocument(id: string) {
  const org = await editableOrg();
  if (!org) return;
  const doc = await db().orgDocument.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!doc) return;
  const removed = await whileEditable(org.id, (tx) =>
    tx.orgDocument.deleteMany({ where: { id } }),
  );
  if (removed !== LOCKED && removed.count) await deletePrivate(doc.fileId);
}

/** Adds an owner or trustee with an ID document. Returns an error message or null. */
export async function addPerson(name: string, role: string, file: File) {
  const org = await editableOrg();
  if (!org) return LOCKED;
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 120)
    return "Enter the person's full name.";
  if (role !== "OWNER" && role !== "TRUSTEE") return "Choose owner or trustee.";
  const problem = async (tx: Prisma.TransactionClient) =>
    (await tx.orgPerson.count({ where: { organizationId: org.id } })) >=
    MAX_PEOPLE
      ? `You can add ${MAX_PEOPLE} people at most.`
      : null;
  const early = await problem(db());
  if (early) return early;
  const checked = await checkFile(file);
  if ("error" in checked) return checked.error;
  if (!(await allow("orgUpload", org.id))) return TOO_MANY_UPLOADS;
  const sha256 = await fingerprint(file);
  const fileId = await uploadPrivate(
    file,
    `orgs/${org.id}/people`,
    checked.ext,
  );
  return keepUpload(org.id, fileId, async (tx) => {
    const late = await problem(tx);
    if (late) return late;
    await tx.orgPerson.create({
      data: {
        organizationId: org.id,
        name: clean,
        role: role as OrgPersonRole,
        idFileId: fileId,
        idFileName: cleanName(file.name),
        sha256,
      },
    });
    return null;
  });
}

export async function removePerson(id: string) {
  const org = await editableOrg();
  if (!org) return;
  const person = await db().orgPerson.findFirst({
    where: { id, organizationId: org.id },
  });
  if (!person) return;
  const removed = await whileEditable(org.id, (tx) =>
    tx.orgPerson.deleteMany({ where: { id } }),
  );
  if (removed !== LOCKED && removed.count) await deletePrivate(person.idFileId);
}

/** The sent application, or what is missing. */
async function submit(tx: Prisma.TransactionClient, id: string) {
  const full = await tx.organization.findUniqueOrThrow({
    where: { id },
    include: { people: true, documents: true },
  });
  if (
    !detailsSchema.safeParse({
      ...full,
      website: full.website ?? "",
      fcraNumber: full.fcraNumber ?? "",
      charityNumber: full.charityNumber ?? "",
      bankAccountNumber: "",
      bankSwift: full.bankSwift ?? "",
    }).success ||
    !full.bankAccountEnc
  ) {
    return "Fill in and save all the organization details first.";
  }
  if (!full.people.length)
    return "Add at least one owner or trustee with an ID document.";
  const have = new Set(full.documents.map((d) => d.kind));
  const missing = requiredDocuments(full.country).filter((k) => !have.has(k));
  if (missing.length) return "Upload all the required documents first.";

  await tx.organization.update({
    where: { id },
    data: { status: "SUBMITTED", submittedAt: new Date() },
  });
  // Documents not read yet (the check was off, or failed) get another try.
  for (const d of full.documents) {
    if (d.checkStatus === "SKIPPED" || d.checkStatus === "FAILED")
      await enqueueDocumentCheck(d.id, tx);
  }
  return full;
}

/** Sends the application for review. Returns an error message or null. */
export async function submitApplication() {
  const org = await editableOrg();
  if (!org) return LOCKED;
  // Checked and sent in one step, so nothing can be removed in between.
  const full = await whileEditable(org.id, (tx) => submit(tx, org.id));
  if (typeof full === "string") return full;
  await notifyAdmins(
    `New application: ${full.name}`,
    `${full.name} (${countryName(full.country)}) sent its application. It is ready for review.`,
  );
  return null;
}
