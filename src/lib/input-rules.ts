/**
 * Format rules for inputs, checked by the browser as people type (the form
 * guard shows `data-invalid` in red under the field). They mirror the
 * server's checks, which still run: these only tell people sooner.
 *
 * A pattern must match the whole value. Browsers compile it with the `v`
 * flag, so `( ) / -` are escaped inside [...].
 */

type Rule = { pattern: string; "data-invalid": string };

const rule = (pattern: string, message: string): Rule => ({
  pattern,
  "data-invalid": message,
});

export const RULES = {
  /** At least two letters, so "12" or "--" is refused. */
  legalName: rule(
    String.raw`.*\p{L}.*\p{L}.*`,
    "Enter the legal name in letters, as it is on your registration certificate.",
  ),
  personName: rule(
    String.raw`.*\p{L}.*\p{L}.*`,
    "Enter the person's full name in letters.",
  ),
  registrationNumber: rule(
    String.raw`\s*(?=.*\d)[\p{L}\p{N}][\p{L}\p{N} .\/\(\)\-]*`,
    "Enter the registration number as printed on the certificate, using letters, digits, spaces and / - . only.",
  ),
  fcraNumber: rule(
    String.raw`\s*(\d\s*){9}`,
    "Enter your 9-digit FCRA registration number.",
  ),
  phone: rule(
    String.raw`\s*(?=(\D*\d){7,15}\D*$)\+?[\d\s\(\)\.\-]+`,
    "Enter a phone number of 7 to 15 digits, such as +91 98765 43210.",
  ),
  website: rule(
    String.raw`\s*https?://\S+\.\S+.*`,
    "Start the website with https://, like https://example.org",
  ),
  bankAccountNumber: rule(
    String.raw`[\s\-]*([A-Za-z0-9][\s\-]*){4,34}`,
    "Enter the account number (or IBAN) using letters and digits only.",
  ),
  ifsc: rule(
    String.raw`\s*[A-Za-z]{4}0[A-Za-z0-9]{6}\s*`,
    "Enter the 11-character IFSC code, such as SBIN0000691.",
  ),
  routingNumber: rule(
    String.raw`\s*\d{9}\s*`,
    "Enter the 9-digit routing number.",
  ),
  swift: rule(
    String.raw`\s*([A-Za-z0-9]\s*){8}(([A-Za-z0-9]\s*){3})?`,
    "A SWIFT/BIC code has 8 or 11 letters and digits.",
  ),
  /** Dollars, up to 8 digits and 2 decimals, commas allowed, more than 0. */
  goal: rule(
    String.raw`\s*(?=(,*\d){1,8},*(\.\d{1,2})?\s*$)(?=.*[1-9])[\d,]+(\.\d{1,2})?\s*`,
    "Enter the goal in dollars, like 25000.",
  ),
  /** The same, where 0 is allowed (an optional goal). */
  goalOrZero: rule(
    String.raw`\s*(?=(,*\d){1,8},*(\.\d{1,2})?\s*$)[\d,]+(\.\d{1,2})?\s*`,
    "Enter the goal in dollars, like 25000.",
  ),
  slug: rule(
    String.raw`[a-z0-9]+(-[a-z0-9]+)*`,
    "Use lower-case letters, numbers and single dashes only.",
  ),
} satisfies Record<string, Rule>;

/** The bank code rule for a country, if it has a fixed format. */
export function bankCodeRule(country: string): Rule | object {
  if (country === "IN") return RULES.ifsc;
  if (country === "US") return RULES.routingNumber;
  return {};
}
