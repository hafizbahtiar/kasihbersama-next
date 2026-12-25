import type { FileErasure, OwnedCircles, OwnRecords } from "../types/account.ts"

export interface AccountRepository {
  listOwned(userId: string): Promise<OwnedCircles>
  /**
   * With the circles only they are in, and those they closed. What they added to
   * other circles stays, without them. Leaves a note of every picture to delete.
   * False, with nothing changed, for a super admin and for someone who owns an
   * open circle with other members.
   */
  erase(userId: string): Promise<boolean>
  /** The oldest pictures still to delete, whoever's they were. */
  listFiles(): Promise<FileErasure[]>
  /** They are deleted. */
  forgetFiles(files: FileErasure): Promise<void>
  read(userId: string): Promise<OwnRecords>
}
