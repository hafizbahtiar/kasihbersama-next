import type { OwnedCircles, OwnRecords } from "../types/account.ts"

export interface AccountRepository {
  listOwned(userId: string): Promise<OwnedCircles>
  /**
   * Closes the circles only they are in, so nobody can join any more. Answers
   * with every closed circle they own, also those closed long ago.
   */
  closeOwned(userId: string): Promise<string[]>
  /**
   * False, with nothing changed, for a super admin and for someone who still
   * owns an open circle. What they added to other circles stays, without them.
   */
  erase(userId: string): Promise<boolean>
  read(userId: string): Promise<OwnRecords>
}
