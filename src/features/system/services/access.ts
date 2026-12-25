import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"

/** Everyone reads system data through the forms. Only super admins change it. */
export function requireSuperAdmin(user: AuthUser) {
  if (!user.isSuperAdmin) {
    throw new AppError(
      "system.forbidden",
      "Hanya super admin boleh menukar data sistem."
    )
  }
}

export const alreadyListed = () =>
  new AppError("system.duplicate", "Ini sudah ada dalam senarai.")

export const notListed = () =>
  new AppError("system.not_found", "Rekod ini tidak dijumpai.")

export function parseActive(value: unknown) {
  if (typeof value !== "boolean") {
    throw new AppError("system.choice.invalid", "Pilihan ini tidak sah.")
  }
  return value
}

export type Limiter = {
  allow(key: string, limit: number, windowMs: number): Promise<boolean>
}

/** So one stolen login cannot suspend or erase everything at once. */
export async function limitChanges(limiter: Limiter, { id }: AuthUser) {
  if (!(await limiter.allow(`system:change:${id}`, 50, 24 * 60 * 60_000))) {
    throw new AppError(
      "rate_limit.exceeded",
      "Had 50 perubahan sehari sudah dicapai. Cuba lagi esok."
    )
  }
}
