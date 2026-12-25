import type { AuthUser, EmailTokenPurpose } from "../types/auth.ts"

export type Account = AuthUser & {
  isEmailVerified: boolean
  isSuspended: boolean
  needsSecondStep: boolean
  /** Null until the person chooses one, as with a seeded super admin. */
  passwordHash: string | null
}

type EmailToken = {
  tokenHash: string
  userId: string
  purpose: EmailTokenPurpose
  expiresAt: Date
  /** For `change_email` only. */
  newEmail?: string
}

type NewSession = {
  tokenHash: string
  userId: string
  /** The hash just checked: a password changed meanwhile starts no session. */
  passwordHash: string
  expiresAt: Date
}

export interface AuthRepository {
  findAccount(email: string): Promise<Account | undefined>
  /** The new account's id, or undefined when the email is taken. */
  createAccount(account: {
    displayName: string
    email: string
    passwordHash: string
  }): Promise<string | undefined>

  /** The same password, hashed another way. Nothing if it changed meanwhile. */
  replaceHash(userId: string, oldHash: string, newHash: string): Promise<void>
  /** False when the password changed since it was checked. */
  createSession(session: NewSession): Promise<boolean>
  /** Nobody, while the session still owes the second step. */
  findSessionUser(tokenHash: string): Promise<AuthUser | undefined>
  /** Whether this session gave a password, passkey or code after `since`. */
  provedSince(tokenHash: string, since: Date): Promise<boolean>
  deleteSession(tokenHash: string): Promise<void>
  /** Every live login of this person except the one with this token. */
  countOtherSessions(userId: string, tokenHash: string): Promise<number>
  deleteOtherSessions(userId: string, tokenHash: string): Promise<void>

  /** Earlier links keep working until one of them is used. */
  saveEmailToken(token: EmailToken): Promise<void>
  /** Whose live link it is. */
  findEmailTokenOwner(
    tokenHash: string,
    purpose: EmailTokenPurpose
  ): Promise<Pick<AuthUser, "email" | "displayName"> | undefined>
  /** Both spend the link, and answer false when it was spent or expired. */
  verifyEmail(tokenHash: string): Promise<boolean>
  resetPassword(tokenHash: string, passwordHash: string): Promise<boolean>
  /** As the two above. Also false when the new email was taken meanwhile. */
  changeEmail(tokenHash: string): Promise<boolean>
  /**
   * Ends the other sessions and every unused link, and swaps this session's
   * token. False when the password changed since it was checked.
   */
  changePassword(change: {
    userId: string
    oldHash: string
    newHash: string
    sessionTokenHash: string
    newSessionTokenHash: string
  }): Promise<boolean>
}
