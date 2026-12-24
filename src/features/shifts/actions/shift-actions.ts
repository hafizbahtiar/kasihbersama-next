"use server"

import { requireUser } from "@/features/auth/services/session"
import type { AuthUser } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getShiftService } from "../services"
import type { ShiftService } from "../services/shift-service"
import type { ShiftInput } from "../types/shift"

async function run<T>(
  work: (shifts: ShiftService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getShiftService(), user))
}

export async function addShiftAction(circleId: string, input: ShiftInput) {
  return run((shifts, user) => shifts.add(user, circleId, input))
}

export async function editShiftAction(
  circleId: string,
  shiftId: string,
  input: ShiftInput,
  seenAssigneeId: string | null
) {
  return run((shifts, user) =>
    shifts.edit(user, circleId, shiftId, input, seenAssigneeId)
  )
}

export async function takeShiftAction(circleId: string, shiftId: string) {
  return run((shifts, user) => shifts.take(user, circleId, shiftId))
}

export async function removeShiftAction(circleId: string, shiftId: string) {
  return run((shifts, user) => shifts.remove(user, circleId, shiftId))
}
