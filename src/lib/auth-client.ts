import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Sign-in forms handle the second step themselves (twoFactorRedirect), so
// the plugin is not given a page to jump to.
export const authClient = createAuthClient({
  plugins: [twoFactorClient()],
  fetchOptions: {
    // Without a connection fetch throws, which would leave a form waiting
    // forever. This way it is an ordinary error (see authProblem).
    customFetchImpl: async (input, init) => {
      try {
        return await fetch(input, init);
      } catch (error) {
        if (init?.signal?.aborted) throw error;
        return Response.json({ code: "NO_REPLY" }, { status: 503 });
      }
    },
  },
});
