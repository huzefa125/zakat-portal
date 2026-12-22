import { unstable_rethrow } from "next/navigation";

export const NO_REPLY =
  "We couldn't reach the server, so nothing was saved. Check your internet connection and try again.";

/**
 * Wraps a server action for useActionState: a lost connection or a server
 * fault comes back as a message in the form, with everything typed still
 * there, instead of replacing the page with an error. Redirects still work.
 */
export function orProblem<S, F>(
  action: (state: S, form: F) => Promise<S>,
  problem: S,
) {
  return async (state: S, form: F): Promise<S> => {
    try {
      return await action(state, form);
    } catch (error) {
      unstable_rethrow(error);
      return problem;
    }
  };
}
