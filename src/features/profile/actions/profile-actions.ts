"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import type { Address } from "@/features/system/types/system"
import { getProfileService } from "../services"
import type { ProfileInput, ShareableField } from "../types/profile"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

export async function saveProfileAction(input: ProfileInput) {
  const user = await requireUser("/profile")
  return toActionResult(() => getProfileService().save(user, input))
}

export async function saveAddressAction(input: Address) {
  const user = await requireUser("/profile")
  return toActionResult(() => getProfileService().saveAddress(user, input))
}

export async function shareProfileAction(
  circleId: string,
  field: ShareableField,
  isShared: boolean
) {
  const user = await requireUser("/profile")
  return toActionResult(() =>
    getProfileService().share(user, circleId, field, isShared)
  )
}
