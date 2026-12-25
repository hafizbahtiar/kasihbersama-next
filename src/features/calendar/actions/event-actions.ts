"use server"

import { requireUser } from "@/features/auth/services/session"
import { toActionResult } from "@/shared/lib/action-result"

import { getEventService } from "../services"
import type { EventId, FamilyEventInput } from "../types/calendar"

// `requireUser` stays outside `toActionResult`, which would swallow the redirect.

/** Without a circle, only the person themself sees it. */
export async function addEventAction(
  circleIds: string[],
  input: FamilyEventInput,
  newId: string
) {
  const user = await requireUser("/calendar")
  return toActionResult(() =>
    getEventService().add(user, circleIds, input, newId)
  )
}

/** `seen`: the event before the form changed it. */
export async function editEventAction(
  ids: EventId[],
  input: FamilyEventInput,
  seen: FamilyEventInput
) {
  const user = await requireUser("/calendar")
  return toActionResult(() => getEventService().edit(user, ids, input, seen))
}

export async function removeEventAction(ids: EventId[]) {
  const user = await requireUser("/calendar")
  return toActionResult(() => getEventService().remove(user, ids))
}
