import type { R2Bucket } from "@cloudflare/workers-types"

/** Storage fails for a moment now and then, and nobody comes back to delete. */
async function insist<T>(work: () => Promise<T>) {
  for (const wait of [100, 400]) {
    try {
      return await work()
    } catch {
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
  return work()
}

/** Private files. The bucket is never public: our own routes check who asks. */
export class FileStore {
  private readonly bucket: R2Bucket

  constructor(bucket: R2Bucket) {
    this.bucket = bucket
  }

  async put(key: string, content: ArrayBuffer) {
    await this.bucket.put(key, content)
  }

  async read(key: string) {
    return (await this.bucket.get(key))?.arrayBuffer()
  }

  async delete(key: string) {
    await insist(() => this.bucket.delete(key))
  }

  /** Everything in a folder. `folder` ends with a slash. */
  async deleteAll(folder: string) {
    let keys: string[]
    do {
      const { objects } = await insist(() =>
        this.bucket.list({ prefix: folder })
      )
      keys = objects.map(({ key }) => key)
      if (keys.length) {
        await insist(() => this.bucket.delete(keys))
      }
    } while (keys.length)
  }
}
