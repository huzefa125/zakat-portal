import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The admin panel is English only, so it skips the language routing.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // A quick first check on the cookie's presence only. Every admin page
    // still checks the session and the role on the server.
    if (pathname !== "/admin/login" && !getSessionCookie(request)) {
      const login = new URL("/admin/login", request.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  }

  return intl(request);
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: "/((?!api|_next|.*\\..*).*)",
};
