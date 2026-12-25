import type { FileStore } from "../../../infrastructure/storage/file-store.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { readJpeg } from "../../../shared/lib/read-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { PhotoRepository } from "../repositories/photo-repository.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: PhotoRepository
  files: Pick<FileStore, "put" | "read" | "delete">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

const keyOf = (photoId: string) => `receipts/${photoId}`

/** The pictures of receipts. Each has its own id, so a browser may keep it. */
export class ReceiptPhotos {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /**
   * Stores `picture` around `work`, which saves the id it is given: undefined
   * leaves the one there is, null takes it away. Whichever file no payment has
   * afterwards is deleted, also when `work` failed or had been done before.
   */
  async replace<T>(
    user: AuthUser,
    picture: unknown,
    before: string | null,
    work: (photoId: string | null) => Promise<T>
  ) {
    const photoId =
      picture === undefined
        ? before
        : picture === null
          ? null
          : await this.store(user, picture)
    try {
      return await work(photoId)
    } finally {
      await this.discardUnused(before, photoId)
    }
  }

  /** Nobody can open them by now, so failing must not undo the change. */
  async discardUnused(...photoIds: (string | null)[]) {
    const ids = photoIds.filter((id) => id !== null)
    if (!ids.length) {
      return
    }
    try {
      const used = await this.deps.repository.used(ids)
      for (const id of new Set(ids)) {
        if (!used.includes(id)) {
          await this.deps.files.delete(keyOf(id))
        }
      }
    } catch (cause) {
      logError(`Receipt pictures ${ids.join(", ")} may still be stored:`, cause)
    }
  }

  /** Undefined for a stranger, as for one that does not exist. */
  async read(viewer: AuthUser, photoId: string) {
    return (await this.deps.repository.canSee(viewer.id, photoId))
      ? this.deps.files.read(keyOf(photoId))
      : undefined
  }

  private async store(user: AuthUser, picture: unknown) {
    const content = await readJpeg(picture)
    if (!content) {
      throw new AppError(
        "receipt.photo.invalid",
        "Gambar resit ini tidak boleh digunakan."
      )
    }
    if (
      !(await this.deps.limiter.allow(`receipt:photo:${user.id}`, 100, DAY))
    ) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had gambar hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    const photoId = crypto.randomUUID()
    await this.deps.files.put(keyOf(photoId), content)
    return photoId
  }
}
