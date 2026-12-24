import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { FileStore } from "./file-store"

/** Call it inside a request, as `getDatabase`. */
export const getFileStore = () =>
  new FileStore(getCloudflareContext().env.FILES)
