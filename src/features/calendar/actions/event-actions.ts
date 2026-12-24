"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getEventService } from "../services"
import type { FamilyEventInput } from "../types/calendar"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

export async function addEventAction(
  circleId: string,
  input: FamilyEventInput
) {
  const user = await requireUser("/home")
  return toActionResult(() => getEventService().add(user, circleId, input))
}

export async function editEventAction(
  circleId: string,
  eventId: string,
  input: FamilyEventInput
) {
  const user = await requireUser("/home")
  return toActionResult(() =>
    getEventService().edit(user, circleId, eventId, input)
  )
}

export async function removeEventAction(circleId: string, eventId: string) {
  const user = await requireUser("/home")
  return toActionResult(() => getEventService().remove(user, circleId, eventId))
}
