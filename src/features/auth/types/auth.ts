export type AuthUser = {
  id: string
  email: string
  displayName: string
  /** Null without a picture. */
  avatarId: string | null
  isSuperAdmin: boolean
}

export type RegisterInput = {
  displayName: string
  email: string
  password: string
}

/** The code is only read when two-step login is on. */
export type Proof = { password: string; code: string }
export type ChangePasswordInput = Proof & { newPassword: string }
export type ChangeEmailInput = Proof & { email: string }

export type EmailTokenPurpose =
  "verify_email" | "reset_password" | "change_email"

export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 256
