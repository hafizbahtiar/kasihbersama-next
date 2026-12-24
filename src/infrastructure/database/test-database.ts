import { readdirSync, readFileSync } from "node:fs"
import { getPlatformProxy } from "wrangler"

import { createDatabase } from "./client.ts"

/** A real, empty D1 with every migration applied, and an empty bucket. Gone after `dispose()`. */
export async function createTestDatabase() {
  const proxy = await getPlatformProxy<CloudflareEnv>({
    persist: false,
    remoteBindings: false,
  })
  const d1 = proxy.env.DB
  const folder = new URL("./migrations/", import.meta.url)
  const files = readdirSync(folder).filter((file) => file.endsWith(".sql"))
  for (const file of files.sort()) {
    const statements = readFileSync(new URL(file, folder), "utf8").split(
      "--> statement-breakpoint"
    )
    await d1.batch(statements.map((statement) => d1.prepare(statement)))
  }
  return {
    db: createDatabase(d1),
    bucket: proxy.env.FILES,
    dispose: () => proxy.dispose(),
  }
}
