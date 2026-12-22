import { z } from "zod";
import type {
  DocCheckStatus,
  OrgDocumentKind,
} from "@/generated/prisma/client";

/**
 * What the AI read from one document. Blank text means "not on the document".
 * The comparisons with the application are made here, in code, each time the
 * page loads, so they follow the organization's latest details.
 */
export const extractedSchema = z.object({
  readable: z.boolean(),
  readabilityNote: z.string().max(500).default(""),
  documentType: z.string().max(200).default(""),
  matchesExpectedType: z.boolean(),
  organizationName: z.string().max(300).default(""),
  registrationNumber: z.string().max(100).default(""),
  issueDate: z.string().max(20).default(""),
  expiryDate: z.string().max(20).default(""),
  address: z.string().max(600).default(""),
  editingSigns: z.boolean(),
  editingNote: z.string().max(500).default(""),
});

export type Extracted = z.infer<typeof extractedSchema>;

export type Flag = {
  code:
    | "CHECKING"
    | "CHECK_OFF"
    | "CHECK_FAILED"
    | "UNREADABLE"
    | "WRONG_TYPE"
    | "NAME_MISMATCH"
    | "NAME_MISSING"
    | "NUMBER_MISMATCH"
    | "NUMBER_MISSING"
    | "EXPIRED"
    | "EXPIRES_SOON"
    | "EDITED"
    | "DUPLICATE"
    | "SAME_FILE_TWICE";
  /** "danger" needs a close look; "warn" is worth a look; "info" is a status. */
  level: "danger" | "warn" | "info";
  message: string;
};

/** Flags the organization itself sees, so it can fix them before sending. */
const SHOWN_TO_ORGANIZATION = new Set<Flag["code"]>([
  "CHECKING",
  "UNREADABLE",
  "WRONG_TYPE",
  "NAME_MISMATCH",
  "NUMBER_MISMATCH",
  "EXPIRED",
  "EXPIRES_SOON",
]);

export type FlagInput = {
  kind: OrgDocumentKind;
  checkStatus: DocCheckStatus;
  extracted: unknown;
  /** Names of other organizations that uploaded the very same file. */
  usedByOthers: string[];
  /** The same file is also uploaded as another document of this organization. */
  usedTwiceHere: boolean;
};

export type OrgFacts = {
  name: string;
  registrationNumber: string;
  fcraNumber: string | null;
  charityNumber: string | null;
};

const STOP_WORDS = new Set(["the", "of", "and"]);

function words(name: string) {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(" ")
    .filter((w) => w && !STOP_WORDS.has(w));
}

/** True when two organization names are the same apart from small changes. */
export function sameName(a: string, b: string) {
  const x = words(a);
  const y = words(b);
  if (!x.length || !y.length) return false;
  if (x.join("") === y.join("")) return true;
  const shared = x.filter((w) => y.includes(w)).length;
  // Most of the words of the shorter name appear in the longer one.
  return shared / Math.min(x.length, y.length) >= 0.75;
}

const bare = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** True when two registration numbers match, ignoring spaces and punctuation. */
export function sameNumber(a: string, b: string) {
  const x = bare(a);
  const y = bare(b);
  if (x.length < 4 || y.length < 4) return x === y && x !== "";
  return x === y || x.includes(y) || y.includes(x);
}

/** The number the application gives for this kind of document, if any. */
function submittedNumber(kind: OrgDocumentKind, org: OrgFacts) {
  switch (kind) {
    case "REGISTRATION":
      return org.registrationNumber;
    case "FCRA":
      return org.fcraNumber ?? "";
    case "CHARITY":
      return org.charityNumber ?? "";
    default:
      return "";
  }
}

const DAY = 24 * 60 * 60 * 1000;

function parseDay(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const at = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** Everything worth an admin's attention about one document. */
export function documentFlags(
  doc: FlagInput,
  org: OrgFacts,
  today = new Date(),
): Flag[] {
  const flags: Flag[] = [];
  if (doc.usedByOthers.length) {
    flags.push({
      code: "DUPLICATE",
      level: "danger",
      message: `The exact same file was also uploaded by: ${doc.usedByOthers.join(", ")}.`,
    });
  }
  if (doc.usedTwiceHere) {
    flags.push({
      code: "SAME_FILE_TWICE",
      level: "warn",
      message:
        "The same file is uploaded here as another document too, so one of them is probably the wrong file.",
    });
  }

  if (doc.checkStatus === "PENDING") {
    flags.push({
      code: "CHECKING",
      level: "info",
      message: "This document is still being checked.",
    });
    return flags;
  }
  if (doc.checkStatus === "SKIPPED") {
    flags.push({
      code: "CHECK_OFF",
      level: "info",
      message:
        "Not checked by AI: GEMINI_API_KEY is not set. Check this document by hand.",
    });
    return flags;
  }
  const parsed = extractedSchema.safeParse(doc.extracted);
  if (doc.checkStatus === "FAILED" || !parsed.success) {
    flags.push({
      code: "CHECK_FAILED",
      level: "warn",
      message:
        "The AI check could not read this file. Check it by hand, or use Check again.",
    });
    return flags;
  }
  const x = parsed.data;

  if (!x.readable) {
    flags.push({
      code: "UNREADABLE",
      level: "danger",
      message: `The document is hard to read${x.readabilityNote ? `: ${x.readabilityNote}` : "."}`,
    });
  }
  if (!x.matchesExpectedType) {
    flags.push({
      code: "WRONG_TYPE",
      level: "danger",
      message: `This does not look like the document asked for${x.documentType ? `. It looks like: ${x.documentType}.` : "."}`,
    });
  }
  if (x.editingSigns) {
    flags.push({
      code: "EDITED",
      level: "danger",
      message: `Possible editing or tampering${x.editingNote ? `: ${x.editingNote}` : "."}`,
    });
  }

  // Name and number only make sense on the organization's own certificates.
  if (doc.kind !== "OTHER") {
    if (!x.organizationName) {
      flags.push({
        code: "NAME_MISSING",
        level: "warn",
        message: "No organization name was found on the document.",
      });
    } else if (!sameName(x.organizationName, org.name)) {
      flags.push({
        code: "NAME_MISMATCH",
        level: "danger",
        message: `The name on the document, "${x.organizationName}", does not match the application, "${org.name}".`,
      });
    }

    const submitted = submittedNumber(doc.kind, org);
    if (submitted) {
      if (!x.registrationNumber) {
        flags.push({
          code: "NUMBER_MISSING",
          level: "warn",
          message: "No registration number was found on the document.",
        });
      } else if (!sameNumber(x.registrationNumber, submitted)) {
        flags.push({
          code: "NUMBER_MISMATCH",
          level: "danger",
          message: `The number on the document, "${x.registrationNumber}", does not match the application, "${submitted}".`,
        });
      }
    }
  }

  const expires = parseDay(x.expiryDate);
  if (expires) {
    const left = expires.getTime() - today.getTime();
    if (left < 0) {
      flags.push({
        code: "EXPIRED",
        level: "danger",
        message: `This certificate expired on ${x.expiryDate}.`,
      });
    } else if (left < 60 * DAY) {
      flags.push({
        code: "EXPIRES_SOON",
        level: "warn",
        message: `This certificate expires on ${x.expiryDate}.`,
      });
    }
  }
  return flags;
}

/** The flags an organization sees, worded for it. */
export function organizationFlags(flags: Flag[]) {
  return flags
    .filter((f) => SHOWN_TO_ORGANIZATION.has(f.code))
    .map((f) => ({
      ...f,
      message:
        f.code === "CHECKING"
          ? "We are checking this document."
          : f.code === "UNREADABLE"
            ? "We could not read this document clearly. Upload a sharper scan or photo of the whole page."
            : f.code === "WRONG_TYPE"
              ? "This does not look like the document asked for. Check you chose the right file."
              : f.code === "NAME_MISMATCH"
                ? "The organization name on this document is different from the legal name in your details. Fix your details or upload the right document."
                : f.code === "NUMBER_MISMATCH"
                  ? "The registration number on this document is different from the one in your details. Fix your details or upload the right document."
                  : f.code === "EXPIRED"
                    ? "This certificate has expired. Upload the current one."
                    : f.message,
    }));
}
