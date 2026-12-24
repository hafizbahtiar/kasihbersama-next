import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import type {
  CircleRepository,
  MemberRef,
} from "../repositories/circle-repository.ts"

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
