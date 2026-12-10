/**
 * The header that holds the real client address. Nginx sets X-Real-IP from
 * Cloudflare's CF-Connecting-IP. On a host without that Nginx, set
 * CLIENT_IP_HEADER to the header its proxy sets and that clients cannot forge.
 * Never use X-Forwarded-For here.
 */
export const ipHeader = (
  process.env.CLIENT_IP_HEADER || "x-real-ip"
).toLowerCase();
const header = ipHeader;

let warned = false;

export const clientIp = (request: Request) => {
  const ip = request.headers.get(header)?.trim();
  if (ip) return ip;
  if (process.env.NODE_ENV === "production" && !warned) {
    warned = true;
    console.error(
      `clientIp: no "${header}" header; all visitors share one rate limit. Set CLIENT_IP_HEADER.`,
    );
  }
  return "local";
};
