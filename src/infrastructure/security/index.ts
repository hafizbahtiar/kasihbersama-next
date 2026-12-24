import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { SecretBox } from "./secret-box"

/** In production, only the key set on Cloudflare counts, as with APP_URL. */
export function getSecretBox() {
  if (process.env.NODE_ENV !== "production") {
    return new SecretBox(Buffer.alloc(32, "development only"))
  }
  const key = getCloudflareContext().env.DATA_KEY
  if (!key) {
    throw new Error("Set DATA_KEY: npx wrangler secret put DATA_KEY")
  }
  return new SecretBox(Buffer.from(key, "base64"))
}
