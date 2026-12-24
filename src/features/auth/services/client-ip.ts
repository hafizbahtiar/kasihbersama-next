import "server-only"

import { headers } from "next/headers"

/** Set by Cloudflare itself. Anything else could be made up by the caller. */
export const clientIp = async () =>
  (await headers()).get("cf-connecting-ip") ?? "unknown"
