import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare"
import type { NextConfig } from "next"

const isDev = process.env.NODE_ENV === "development"

// 'unsafe-inline' because pages are built ahead of time, so they cannot carry a
// fresh nonce. It still stops scripts, frames and forms from other sites.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ")

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // The camera for this site only, to scan the QR code on a receipt.
    value: "camera=(self), microphone=(), geolocation=()",
  },
  // This domain only: subdomains may belong to other projects.
  ...(isDev
    ? []
    : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
]

const nextConfig: NextConfig = {
  // The code relies on it: nothing is memoized by hand.
  reactCompiler: true,
  poweredByHeader: false,
  // Without it, losing the connection replaces the page with the browser's own
  // error page. With it, what was pressed waits and is sent once back online.
  experimental: {
    useOffline: true,
    // A receipt's picture at 95% quality is over the usual 1 MB.
    serverActions: { bodySizeLimit: "3mb" },
  },
  headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
  allowedDevOrigins: ["kasihbersama-next.test"],
  // `next dev` would otherwise print every action's arguments, passwords included.
  logging: { serverFunctions: false },
  // Leave cacheComponents off: OpenNext cannot run it on Cloudflare yet, and
  // every page hangs there while `next dev` looks fine.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig

// Gives `next dev` the local D1 database and R2 bucket described in wrangler.jsonc.
void initOpenNextCloudflareForDev()
