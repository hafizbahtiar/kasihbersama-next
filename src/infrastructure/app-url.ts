import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { appUrl } from "@/config/env"

/**
 * In production, only what is set on Cloudflare counts. A build also carries a
 * copy of this computer's `.env`, which would send people to a local address.
 */
export const getAppUrl = () =>
  process.env.NODE_ENV === "production"
    ? appUrl({
        APP_URL: getCloudflareContext().env.APP_URL,
        NODE_ENV: "production",
      })
    : appUrl()
