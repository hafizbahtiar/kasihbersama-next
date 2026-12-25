import type { AccountRow } from "../types/account.ts"

export interface AccountRepository {
  list(): Promise<AccountRow[]>
  find(id: string): Promise<AccountRow | undefined>
  /**
   * False when nothing changed: `actorId` no longer runs the platform, or `id`
   * is a super admin or already so. Suspending also ends all their logins.
   */
  setSuspended(
    actorId: string,
    id: string,
    isSuspended: boolean
  ): Promise<boolean>
}
