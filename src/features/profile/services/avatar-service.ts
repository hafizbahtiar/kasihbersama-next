import type { FileStore } from "../../../infrastructure/storage/file-store.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type { AvatarRepository } from "../repositories/avatar-repository.ts"

const DAY = 24 * 60 * 60_000
/** Far above what the browser makes, and below what a server action accepts. */
const MAX_BYTES = 800_000

type Dependencies = {
  repository: AvatarRepository
  files: Pick<FileStore, "put" | "read" | "delete">
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
}

const keyOf = (avatarId: string) => `avatars/${avatarId}`

/** Each picture has its own id, so a browser may keep it for good. */
export class AvatarService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  /** The browser made it a small JPEG already, but anyone can call this. */
  async save(user: AuthUser, picture: unknown) {
    if (!(picture instanceof Blob) || picture.size > MAX_BYTES) {
      throw invalid()
    }
    const content = await picture.arrayBuffer()
    const start = new Uint8Array(content).subarray(0, 3)
    if (start[0] !== 0xff || start[1] !== 0xd8 || start[2] !== 0xff) {
      throw invalid()
    }
    if (!(await this.deps.limiter.allow(`avatar:${user.id}`, 20, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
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
      logError(`Picture ${avatarId} is still stored:`, cause)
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
