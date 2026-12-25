import type { FileStore } from "../../../infrastructure/storage/file-store.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { mayBeJpeg, readJpeg } from "../../../shared/lib/read-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type {
  PhotoOwner,
  PhotoRepository,
} from "../repositories/photo-repository.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: PhotoRepository
  files: Pick<FileStore, "put" | "read" | "delete" | "deleteAll">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/**
 * A folder for each circle or person, so all of one can be found or deleted at
 * once. Not by month: a payment's date can be corrected, a file cannot move.
 */
const folderOf = (owner: PhotoOwner) =>
  "circleId" in owner
    ? `receipts/circles/${owner.circleId}/`
    : `receipts/users/${owner.userId}/`
const keyOf = (owner: PhotoOwner, photoId: string) =>
  `${folderOf(owner)}${photoId}.jpg`

/** The pictures of receipts. Each has its own id. */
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
    owner: PhotoOwner,
    picture: unknown,
    before: string | null,
    work: (photoId: string | null) => Promise<T>
  ) {
    const photoId =
      picture === undefined
        ? before
        : picture === null
          ? null
          : await this.store(user, owner, picture)
    try {
      return await work(photoId)
    } finally {
      await this.discardUnused(owner, before, photoId)
    }
  }

  /** Nobody can open them by now, so failing must not undo the change. */
  async discardUnused(owner: PhotoOwner, ...photoIds: (string | null)[]) {
    const ids = photoIds.filter((id) => id !== null)
    if (!ids.length) {
      return
    }
    try {
      const used = await this.deps.repository.used(ids)
      for (const id of new Set(ids)) {
        if (!used.includes(id)) {
          await this.deps.files.delete(keyOf(owner, id))
        }
      }
    } catch (cause) {
      logError(
        `May still be stored, to delete by hand: ${ids.map((id) => keyOf(owner, id)).join(", ")}`,
        cause
      )
    }
  }

  /** Also those no payment has, left by a failure. Only for a deleted circle. */
  async eraseCircle(circleId: string) {
    await this.deps.files.deleteAll(folderOf({ circleId }))
  }

  /** Those of nobody but them. Only for an account that is going too. */
  async eraseUser(userId: string) {
    await this.deps.files.deleteAll(folderOf({ userId }))
  }

  /** Undefined for a stranger, as for one that does not exist. */
  async read(viewer: AuthUser, photoId: string) {
    const owner = await this.deps.repository.ownerFor(viewer.id, photoId)
    return owner && this.deps.files.read(keyOf(owner, photoId))
  }

  private async store(user: AuthUser, owner: PhotoOwner, picture: unknown) {
    // Counted before it is opened, which costs time and memory.
    if (!mayBeJpeg(picture)) {
      throw invalid()
    }
    if (
      !(await this.deps.limiter.allow(`receipt:photo:${user.id}`, 100, DAY))
    ) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had gambar hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    const content = await readJpeg(picture)
    if (!content) {
      throw invalid()
    }
    const photoId = crypto.randomUUID()
    await this.deps.files.put(keyOf(owner, photoId), content)
    return photoId
  }
}

const invalid = () =>
  new AppError(
    "receipt.photo.invalid",
    "Gambar resit ini tidak boleh digunakan."
  )
