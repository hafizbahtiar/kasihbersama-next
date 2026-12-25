"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getAddressService } from "../services"
import type { AddressInput } from "../types/profile"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

export async function addAddressAction(input: AddressInput, newId: string) {
  const user = await requireUser("/profile")
  return toActionResult(() => getAddressService().add(user, input, newId))
}

export async function editAddressAction(id: string, input: AddressInput) {
  const user = await requireUser("/profile")
  return toActionResult(() => getAddressService().edit(user, id, input))
}

export async function removeAddressAction(id: string) {
  const user = await requireUser("/profile")
  return toActionResult(() => getAddressService().remove(user, id))
}
