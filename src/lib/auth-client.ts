import { twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Sign-in forms handle the second step themselves (twoFactorRedirect), so
// the plugin is not given a page to jump to.
export const authClient = createAuthClient({ plugins: [twoFactorClient()] });
