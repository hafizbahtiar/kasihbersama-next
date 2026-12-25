import type { AuthUser } from "../../auth/types/auth.ts"
import { asId } from "../../circles/services/access.ts"
import type { DeletedCircleRepository } from "../repositories/deleted-circle-repository.ts"
import { notListed, requireSuperAdmin } from "./access.ts"

type Dependencies = {
  repository: DeletedCircleRepository
  photos: { eraseCircle(circleId: string): Promise<void> }
}

/** Deleting a circle only closes it. This erases one for good, when asked to. */
export class DeletedCircleService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  async list(user: AuthUser) {
    requireSuperAdmin(user)
    return this.deps.repository.list()
  }

  async erase(user: AuthUser, id: unknown) {
    requireSuperAdmin(user)
    const circle = await this.deps.repository.find(asId(id))
    if (!circle) {
      throw notListed()
    }
    // Pictures first: if they fail, the circle is still listed to try again,
    // while without its row nobody would know they are there.
    await this.deps.photos.eraseCircle(circle.id)
    if (!(await this.deps.repository.erase(user.id, circle.id))) {
      throw notListed()
    }
  }
}
