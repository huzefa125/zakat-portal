/** A paragraph, or a bulleted list when it is an array. */
export type LegalBlock = string | string[];

export type LegalSection = { heading: string; body: LegalBlock[] };

export type LegalDoc = {
  title: string;
  intro: string;
  sections: LegalSection[];
};

export type LegalContent = { privacy: LegalDoc; terms: LegalDoc };

/**
 * When the text last changed. Update it with every change to the policies.
 * Placeholders in square brackets, such as [ORG LEGAL NAME], must be filled
 * in before launch: search the folder for "[".
 */
export const LEGAL_UPDATED = "2026-12-18";
