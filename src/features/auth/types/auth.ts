export type AuthUser = {
  id: string
  email: string
  displayName: string
  isSuperAdmin: boolean
}

export type RegisterInput = {
  displayName: string
  email: string
  password: string
}

export type EmailTokenPurpose = "verify_email" | "reset_password"

export const MIN_PASSWORD_LENGTH = 10
export const MAX_PASSWORD_LENGTH = 256
