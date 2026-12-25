import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import { D1PhotoRepository } from "../repositories/d1-photo-repository.ts"
import { ReceiptPhotos } from "./receipt-photos.ts"

/** For tests: the real rules, with `files` in place of the bucket. */
export const memoryPhotos = (db: Database, files: Map<string, ArrayBuffer>) =>
  new ReceiptPhotos({
    repository: new D1PhotoRepository(db),
    limiter: new RateLimiter(db),
    files: {
      put: async (key, content) => void files.set(key, content),
      read: async (key) => files.get(key) as never,
      delete: async (key) => void files.delete(key),
      deleteAll: async (folder) => {
        for (const key of [...files.keys()]) {
          if (key.startsWith(folder)) {
            files.delete(key)
          }
        }
      },
    },
  })
