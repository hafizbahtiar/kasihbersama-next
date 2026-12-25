"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getAccountService, getDeletedCircleService } from "../services"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

export async function setSuspendedAction(id: string, isSuspended: boolean) {
  const user = await requireUser("/system/users")
  return toActionResult(() =>
    getAccountService().setSuspended(user, id, isSuspended)
  )
}

export async function eraseCircleAction(id: string, name: string) {
  const user = await requireUser("/system/circles")
  return toActionResult(() => getDeletedCircleService().erase(user, id, name))
}
