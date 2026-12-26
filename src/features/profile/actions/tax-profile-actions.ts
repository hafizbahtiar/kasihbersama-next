"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getTaxProfileService } from "../services"
import type { TaxProfileInput } from "../types/tax-profile"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

export async function listTaxProfilesAction() {
  const user = await requireUser("/profile")
  return toActionResult(() => getTaxProfileService().list(user))
}

/** The numbers of one, only when they are needed. */
export async function getTaxProfileAction(id: string) {
  const user = await requireUser("/profile")
  return toActionResult(() => getTaxProfileService().get(user, id))
}

export async function addTaxProfileAction(
  input: TaxProfileInput,
  newId: string
) {
  const user = await requireUser("/profile")
  return toActionResult(() => getTaxProfileService().add(user, input, newId))
}

export async function editTaxProfileAction(id: string, input: TaxProfileInput) {
  const user = await requireUser("/profile")
  return toActionResult(() => getTaxProfileService().edit(user, id, input))
}

export async function removeTaxProfileAction(id: string) {
  const user = await requireUser("/profile")
  return toActionResult(() => getTaxProfileService().remove(user, id))
}

export async function renameBusinessAction(id: string, name: string) {
  const user = await requireUser("/home")
  return toActionResult(() =>
    getTaxProfileService().renameBusiness(user, id, name)
  )
}

export async function setBusinessIconAction(id: string, icon: string) {
  const user = await requireUser("/home")
  return toActionResult(() => getTaxProfileService().setIcon(user, id, icon))
}

/** Sends the two numbers to LHDN, and nothing else. */
export async function checkTaxProfileAction(id: string) {
  const user = await requireUser("/profile")
  return toActionResult(() => getTaxProfileService().check(user, id))
}
