import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { isCampaignLive } from "@/modules/campaigns/live";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // The admin panel is English only, so it skips the language routing.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // A quick first check on the cookie's presence only. Every admin page
    // still checks the session and the role on the server.
    const open = [
      "/admin/login",
      "/admin/forgot-password",
      "/admin/reset-password",
    ];
    if (!open.includes(pathname) && !getSessionCookie(request)) {
      const login = new URL("/admin/login", request.url);
      login.searchParams.set("next", pathname);
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  }

  // The organization portal is English only too.
  if (pathname === "/org" || pathname.startsWith("/org/")) {
    const open = [
      "/org/login",
      "/org/signup",
      "/org/forgot-password",
      "/org/reset-password",
    ];
    if (!open.includes(pathname) && !getSessionCookie(request)) {
      const login = new URL("/org/login", request.url);
      // An expired link from an email lands here; the page says so.
      const error = request.nextUrl.searchParams.get("error");
      if (error) login.searchParams.set("error", error);
      return NextResponse.redirect(login);
    }
    return NextResponse.next();
  }

  const response = intl(request);
  return hideMissingCampaign(request, response);
}

/**
 * A campaign that does not exist or is not live gets a real 404. The page
 * itself streams, so by the time it could call notFound() a 200 has been
 * sent; the check has to happen here, before rendering starts.
 */
async function hideMissingCampaign(
  request: NextRequest,
  response: NextResponse,
) {
  const target = response.headers.get("x-middleware-rewrite");
  if (!target) return response;
  const match = /^\/([a-z]{2})\/campaigns\/([^/]+)\/?$/.exec(
    new URL(target).pathname,
  );
  if (!match) return response;
  let slug: string;
  try {
    slug = decodeURIComponent(match[2]);
  } catch {
    slug = "";
  }
  if (slug && (await isCampaignLive(slug))) return response;
  // Any unknown address renders the translated "Page not found" with a 404.
  response.headers.set(
    "x-middleware-rewrite",
    new URL(`/${match[1]}/campaign-not-found`, request.url).toString(),
  );
  return response;
}

export const config = {
  // Everything except API routes, Next internals and files with an extension.
  matcher: "/((?!api|_next|.*\\..*).*)",
};
