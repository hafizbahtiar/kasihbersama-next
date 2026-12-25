import type { FileStore } from "../../../infrastructure/storage/file-store.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { mayBeJpeg, readJpeg } from "../../../shared/lib/read-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { AvatarRepository } from "../repositories/avatar-repository.ts"

const DAY = 24 * 60 * 60_000

type Dependencies = {
  repository: AvatarRepository
  files: Pick<FileStore, "put" | "read" | "delete">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

/** Far above a square of 512 pixels, which is all a browser sends. */
const MAX_BYTES = 800_000
const keyOf = (avatarId: string) => `avatars/${avatarId}`

/** Each picture has its own id, so a browser can ask whether its copy is right. */
export class AvatarService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async save(user: AuthUser, picture: unknown) {
    // Counted before it is opened, which costs time and memory.
    if (!mayBeJpeg(picture, MAX_BYTES)) {
      throw invalid()
    }
    if (!(await this.deps.limiter.allow(`avatar:${user.id}`, 20, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
    const content = await readJpeg(picture, MAX_BYTES)
    if (!content) {
      throw invalid()
    }
    const avatarId = crypto.randomUUID()
    await this.deps.files.put(keyOf(avatarId), content)
    if (
      !(await this.deps.repository.replace(user.id, user.avatarId, avatarId))
    ) {
      await this.discard(avatarId)
      throw changed()
    }
    await this.discard(user.avatarId)
  }

  async remove(user: AuthUser) {
    if (!(await this.deps.repository.replace(user.id, user.avatarId, null))) {
      throw changed()
    }
    await this.discard(user.avatarId)
  }

  /** Unlike `remove`, a failure is told. Only for an account that is going too. */
  async erase({ avatarId }: AuthUser) {
    if (avatarId) {
      await this.deps.files.delete(keyOf(avatarId))
    }
  }

  /** Undefined for a stranger, as for one that does not exist. */
  async read(viewer: AuthUser, avatarId: string) {
    return (await this.deps.repository.canSee(viewer.id, avatarId))
      ? this.deps.files.read(keyOf(avatarId))
      : undefined
  }

  /** Nobody can open it by now, so failing here must not undo the change. */
  private async discard(avatarId: string | null) {
    if (!avatarId) {
      return
    }
    try {
      await this.deps.files.delete(keyOf(avatarId))
    } catch (cause) {
      logError(`Still stored, to delete by hand: ${keyOf(avatarId)}`, cause)
    }
  }
}

const invalid = () =>
  new AppError("avatar.invalid", "Gambar ini tidak boleh digunakan.")

const changed = () =>
  new AppError(
    "avatar.changed",
    "Gambar anda baru sahaja berubah. Muat semula halaman dan cuba lagi."
  )
