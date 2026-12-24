"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getAvatarService } from "../services"

export async function saveAvatarAction(form: FormData) {
  const user = await requireUser("/profile")
  return toActionResult(() =>
    getAvatarService().save(user, form.get("picture"))
  )
}

export async function removeAvatarAction() {
  const user = await requireUser("/profile")
  return toActionResult(() => getAvatarService().remove(user))
}
