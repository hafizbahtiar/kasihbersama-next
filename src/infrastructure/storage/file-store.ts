import type { R2Bucket } from "@cloudflare/workers-types"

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
    await this.bucket.delete(key)
  }

  /** Everything in a folder. `folder` ends with a slash. */
  async deleteAll(folder: string) {
    let objects
    do {
      ;({ objects } = await this.bucket.list({ prefix: folder }))
      if (objects.length) {
        await this.bucket.delete(objects.map(({ key }) => key))
      }
    } while (objects.length)
  }
}
