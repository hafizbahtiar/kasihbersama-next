import { defineCloudflareConfig } from "@opennextjs/cloudflare"
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache"

// shortcut: pages cached at build never refresh, move to R2 when a page revalidates.
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
})
