import type { Authenticator } from "../types/second-step.ts"

type PendingSession = { userId: string; email: string }

export type StoredAuthenticator = Authenticator & { sealedSecret: string }

export type NewAuthenticator = {
  userId: string
  name: string
  sealedSecret: string
  lastStep: number
}

export interface SecondStepRepository {
  /** A live session that gave the password and still owes the second step. */
  findPending(tokenHash: string): Promise<PendingSession | undefined>
  /** Oldest first. */
  listAuthenticators(userId: string): Promise<StoredAuthenticator[]>
  countBackupCodes(userId: string): Promise<number>
  /** Turns the second step on. False when the person already has an app. */
  createFirstAuthenticator(
    authenticator: NewAuthenticator,
    backupCodeHashes: string[]
  ): Promise<boolean>
  /** False when the person has no app, or as many as allowed. */
  createAnotherAuthenticator(authenticator: NewAuthenticator): Promise<boolean>
  /** False when it is gone, or another of theirs has that name. */
  renameAuthenticator(
    userId: string,
    id: string,
    name: string
  ): Promise<boolean>
  /**
   * The last one takes the backup codes with it, which turns the second step
   * off. False when it is gone already, or is a super admin's last one.
   */
  deleteAuthenticator(userId: string, id: string): Promise<boolean>
  /** The old ones stop working. False when the second step is off. */
  replaceBackupCodes(userId: string, codeHashes: string[]): Promise<boolean>
  /** Both spend a code, and answer false when it was already spent. */
  spendStep(authenticatorId: string, step: number): Promise<boolean>
  spendBackupCode(userId: string, codeHash: string): Promise<boolean>
  /** Swaps the token too. False when the session ended meanwhile. */
  passSession(
    oldTokenHash: string,
    session: { tokenHash: string; expiresAt: Date }
  ): Promise<boolean>
}
