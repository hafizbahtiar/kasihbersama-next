import type { Passkey } from "../types/passkey.ts"

export type NewPasskey = {
  id: string
  userId: string
  name: string
  /** base64url. */
  publicKey: string
  signCount: number
  transports: string[]
}

/** With its owner's account, as someone signs in with it. */
export type StoredPasskey = Omit<NewPasskey, "name"> & {
  isEmailVerified: boolean
  isSuspended: boolean
  needsSecondStep: boolean
}

export interface PasskeyRepository {
  /** Without a `userId` it is for signing in: nobody is known yet. */
  saveChallenge(challenge: {
    challengeHash: string
    userId: string | null
    expiresAt: Date
  }): Promise<void>
  /** Each works once. False when spent, expired or made for something else. */
  spendChallenge(challengeHash: string, userId: string | null): Promise<boolean>

  /** Oldest first. */
  list(userId: string): Promise<Passkey[]>
  find(id: string): Promise<StoredPasskey | undefined>
  /** False when it is known already, or there are as many as allowed. */
  create(passkey: NewPasskey): Promise<boolean>
  /** Both false when it is gone already. */
  rename(userId: string, id: string, name: string): Promise<boolean>
  delete(userId: string, id: string): Promise<boolean>
  /** False when it was removed, or used elsewhere, since it was read. */
  createSession(
    passkey: { id: string; signCount: number },
    session: {
      tokenHash: string
      userId: string
      newSignCount: number
      expiresAt: Date
    }
  ): Promise<boolean>
}
