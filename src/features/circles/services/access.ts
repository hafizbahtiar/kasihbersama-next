import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canDoTasks } from "../lib/permissions.ts"
import type {
  CircleRepository,
  MemberRef,
} from "../repositories/circle-repository.ts"
import type { CircleMember } from "../types/circle.ts"

/** What every feature inside a circle checks first. */
export async function requireMember(
  circles: Pick<CircleRepository, "findForUser">,
  user: AuthUser,
  circleId: unknown
) {
  const circle = await circles.findForUser(asId(circleId), user.id)
  if (!circle) {
    throw new AppError("circle.not_found", "Circle ini tidak dijumpai.")
  }
  const actor: MemberRef = {
    circleId: circle.id,
    userId: user.id,
    role: circle.role,
    displayName: user.displayName,
  }
  return { circle, actor }
}

/** A member who may do tasks and shifts. */
export async function requireHelper(
  circles: Pick<CircleRepository, "findForUser">,
  user: AuthUser,
  circleId: unknown
) {
  const { actor } = await requireMember(circles, user, circleId)
  if (!canDoTasks(actor.role)) {
    throw forbidden()
  }
  return actor
}

/** Who some work is for. */
export function pickPerson<P extends { id: string }>(
  persons: P[],
  personId: unknown
) {
  const person = persons.find(({ id }) => id === personId)
  if (!person) {
    throw changed()
  }
  return person
}

/** Who does some work. Undefined for nobody yet, which is null in the input. */
export function pickHelper(members: CircleMember[], assigneeId: unknown) {
  const helper = members.find(
    ({ userId, role }) => userId === assigneeId && canDoTasks(role)
  )
  if (!helper && assigneeId !== null) {
    throw changed()
  }
  return helper
}

export const asId = (value: unknown) => (typeof value === "string" ? value : "")

/** Someone else changed it between the check and the change. */
export const changed = () =>
  new AppError(
    "circle.changed",
    "Circle ini baru sahaja berubah. Muat semula halaman dan cuba lagi."
  )

export function mustApply(isApplied: boolean) {
  if (!isApplied) {
    throw changed()
  }
}

export const forbidden = () =>
  new AppError(
    "circle.forbidden",
    "Peranan anda tidak membenarkan tindakan ini."
  )
