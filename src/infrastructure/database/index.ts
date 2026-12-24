import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { createDatabase } from "./client"

/** Call it inside a request: that is when Cloudflare hands over the database. */
export const getDatabase = () => createDatabase(getCloudflareContext().env.DB)
