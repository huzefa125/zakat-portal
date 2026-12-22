/**
 * Test settings that would open a live site: admin sign-in without a code,
 * emails (with their links) written to disk, or a captcha that always passes.
 */
export function unsafeSettings(env: Record<string, string | undefined>) {
  // The end-to-end tests and local builds run on http://localhost.
  if (env.NODE_ENV !== "production" || !env.SITE_URL?.startsWith("https://"))
    return [];
  const found: string[] = [];
  if (env.ADMIN_2FA_OPTIONAL === "1") found.push("ADMIN_2FA_OPTIONAL is on");
  if (env.MAIL_TO_FILES) found.push("MAIL_TO_FILES is on");
  // Cloudflare's published test secrets: always passes, fails, already used.
  // Allowed on a staging site, where Stripe is in test mode and takes no money.
  const staging = /^[sr]k_test_/.test(env.STRIPE_SECRET_KEY ?? "");
  if (!staging && /^[123]x0{10}/.test(env.TURNSTILE_SECRET_KEY ?? ""))
    found.push("TURNSTILE_SECRET_KEY is a test key");
  return found;
}

/** Stops the process using test settings on a live site. */
export function requireSafeSettings() {
  const found = unsafeSettings(process.env);
  if (found.length) {
    throw new Error(`Not safe for a live site: ${found.join("; ")}.`);
  }
}
