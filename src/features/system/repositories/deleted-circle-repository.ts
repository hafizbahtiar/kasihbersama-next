import type { DeletedCircle } from "../types/account.ts"

export interface DeletedCircleRepository {
  list(): Promise<DeletedCircle[]>
  find(id: string): Promise<DeletedCircle | undefined>
  /** With everything in it. False when it is not deleted, or no longer there. */
  erase(actorId: string, id: string): Promise<boolean>
  /** Whether `erase` was done before. False when `actorId` lost the role. */
  wasErased(actorId: string, id: string): Promise<boolean>
}
