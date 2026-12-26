import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import type { DeletedCircleRepository } from "../repositories/deleted-circle-repository.ts"
import {
  limitChanges,
  notListed,
  requireSuperAdmin,
  type Limiter,
} from "./access.ts"

type Dependencies = {
  repository: DeletedCircleRepository
  photos: { eraseCircle(circleId: string): Promise<void> }
  limiter: Limiter
}

/** Circles closed when deleting one did only that. Now `CircleService.delete` erases. */
export class DeletedCircleService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async list(user: AuthUser) {
    requireSuperAdmin(user)
    return this.deps.repository.list()
  }

  /** `typedName`: the circle's name, typed to be sure it is the right one. */
  async erase(user: AuthUser, rawId: unknown, typedName: unknown) {
    requireSuperAdmin(user)
    await limitChanges(this.deps.limiter, user)
    const { repository, photos } = this.deps
    const id = asId(rawId)
    const circle = await repository.find(id)
    if (circle && asId(typedName).trim() !== circle.name.trim()) {
      throw new AppError(
        "system.circle.name",
        "Nama circle tidak sama. Taip nama itu seperti yang dipaparkan."
      )
    }
    // The database first: it checks the role again, and a picture cannot come
    // back. Erased before, it is asked again for the pictures only.
    const isErased = circle
      ? await repository.erase(user.id, id)
      : await repository.wasErased(user.id, id)
    if (!isErased) {
      throw notListed()
    }
    try {
      await photos.eraseCircle(id)
    } catch (cause) {
      logError(`Pictures of the erased circle ${id} are still stored:`, cause)
      throw new AppError(
        "system.circle.pictures",
        "Circle ini sudah dipadam, tetapi gambarnya belum. Tekan sekali lagi."
      )
    }
  }
}
