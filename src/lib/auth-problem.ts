type AuthError = { status: number; code?: string };

/** What went wrong with a sign-in request, for picking a message. */
export function authProblem({ status, code }: AuthError) {
  if (code === "MISSING_RESPONSE" || code === "VERIFICATION_FAILED")
    return "captcha";
  if (status === 429) return "tooMany";
  if (!status || status >= 500) return "noReply";
  if (code === "EMAIL_NOT_VERIFIED") return "unverified";
  return "refused";
}

/** English wording for the admin panel and the organization portal. */
export function authMessage(error: AuthError, refused: string) {
  switch (authProblem(error)) {
    case "captcha":
      return CAPTCHA;
    case "tooMany":
      return "Too many attempts. Wait a few minutes and try again.";
    case "noReply":
      return "We couldn't reach the server. Check your internet connection and try again.";
    case "unverified":
      return "Verify your email first: we just sent you a new link.";
    default:
      return refused;
  }
}

export const CAPTCHA =
  "The security check above the button is not finished. Wait for it or complete it, then try again.";

export const SIGN_OUT_FAILED =
  "You are still signed in: we couldn't reach the server. Check your internet connection and sign out again.";
