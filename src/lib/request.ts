/** Set by Nginx from Cloudflare's header; never trust X-Forwarded-For here. */
export const clientIp = (request: Request) =>
  request.headers.get("x-real-ip") ?? "local";
