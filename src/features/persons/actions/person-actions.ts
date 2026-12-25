"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getPersonService } from "../services"
import type { PersonService } from "../services/person-service"

async function run<T>(
  work: (persons: PersonService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getPersonService(), user))
}

export async function addPersonAction(
  circleId: string,
  name: string,
  linkedUserId: string | null,
  newId: string
) {
  return run((persons, user) =>
    persons.add(user, circleId, name, linkedUserId, newId)
  )
}

export async function updatePersonAction(
  circleId: string,
  personId: string,
  name: string,
  linkedUserId: string | null
) {
  return run((persons, user) =>
    persons.update(user, circleId, personId, name, linkedUserId)
  )
}

export async function removePersonAction(circleId: string, personId: string) {
  return run((persons, user) => persons.remove(user, circleId, personId))
}
