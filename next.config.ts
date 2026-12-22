import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const isDev = process.env.NODE_ENV === "development";
// HTTPS-only rules would break a plain-HTTP local server.
const https = process.env.SITE_URL?.startsWith("https://") ?? false;
const turnstile = "https://challenges.cloudflare.com";

// No nonces: they need fully dynamic rendering, which partial prerendering
// rules out. frame-ancestors still blocks clickjacking, and the source lists
// limit where scripts, frames and form posts can go.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${turnstile}${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  `connect-src 'self' ${turnstile}`,
  `frame-src ${turnstile}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(https ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  ...(https
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

// Campaign photos uploaded to this site's Cloudinary account. Docker builds
// set only the cloud name: CLOUDINARY_URL holds the API secret, and build
// arguments stay readable in the image.
const cloudinaryCloud = (() => {
  if (process.env.CLOUDINARY_CLOUD_NAME)
    return process.env.CLOUDINARY_CLOUD_NAME;
  try {
    return new URL(process.env.CLOUDINARY_URL ?? "").hostname;
  } catch {
    return "";
  }
})();

const nextConfig: NextConfig = {
  // The end-to-end tests run their own server beside `next dev`, in its own
  // build folder (see playwright.config.ts).
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  poweredByHeader: false,
  images: {
    remotePatterns: cloudinaryCloud
      ? [
          {
            protocol: "https",
            hostname: "res.cloudinary.com",
            pathname: `/${cloudinaryCloud}/image/upload/**`,
            search: "",
          },
        ]
      : [],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  // Organization documents and campaign photos (up to 5 MB each) are
  // uploaded by server action.
  experimental: { serverActions: { bodySizeLimit: "6mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
