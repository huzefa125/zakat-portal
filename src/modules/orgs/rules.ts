import type {
  CampaignReview,
  OrgDocumentKind,
  OrgStatus,
} from "@/generated/prisma/client";

/** Countries an organization can be based in. */
export const COUNTRIES = [
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "CA", name: "Canada" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "MY", name: "Malaysia" },
  { code: "ID", name: "Indonesia" },
  { code: "PK", name: "Pakistan" },
  { code: "BD", name: "Bangladesh" },
  { code: "TR", name: "Türkiye" },
  { code: "EG", name: "Egypt" },
  { code: "KE", name: "Kenya" },
  { code: "NG", name: "Nigeria" },
] as const;

export const isCountry = (code: string) =>
  COUNTRIES.some((c) => c.code === code);

export const countryName = (code: string) =>
  COUNTRIES.find((c) => c.code === code)?.name ?? code;

export const DOCUMENT_LABELS: Record<OrgDocumentKind, string> = {
  REGISTRATION: "Registration certificate (trust, society or company)",
  FCRA: "FCRA registration certificate",
  CHARITY: "Charity or tax-exempt registration certificate",
  PAN: "PAN card of the organization",
  OTHER: "Other supporting document",
};

/** Documents that must be uploaded before an organization can submit. */
export function requiredDocuments(country: string): OrgDocumentKind[] {
  return country === "IN"
    ? ["REGISTRATION", "FCRA", "PAN"]
    : ["REGISTRATION", "CHARITY"];
}

/** Documents an organization may upload, required ones first. */
export function documentChoices(country: string): OrgDocumentKind[] {
  const required = requiredDocuments(country);
  return [...required, "OTHER"];
}

/** The organization can still change its application. */
export const isEditable = (status: OrgStatus) =>
  status === "DRAFT" || status === "NEEDS_INFO";

export const STATUS_LABELS: Record<OrgStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "In review",
  NEEDS_INFO: "Needs information",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUSPENDED: "Suspended",
};

export const REVIEW_LABELS: Record<CampaignReview, string> = {
  APPROVED: "Approved",
  PENDING: "Waiting for review",
  CHANGES: "Changes needed",
};

/** What the bank code is called in each country. */
export function bankCodeLabel(country: string) {
  switch (country) {
    case "IN":
      return "IFSC code";
    case "US":
      return "Routing number";
    case "GB":
      return "Sort code";
    case "CA":
      return "Transit and institution number";
    default:
      return "Bank or branch code";
  }
}
