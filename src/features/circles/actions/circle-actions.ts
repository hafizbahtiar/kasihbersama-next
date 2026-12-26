"use server"

import { getAccountService } from "@/features/account/services"
import { requireUser } from "@/features/auth/services/session"
import type { AuthUser, Proof } from "@/features/auth/types/auth"
import { toActionResult } from "@/shared/lib/action-result"

import { getCircleService } from "../services"
import type { CircleService } from "../services/circle-service"

async function run<T>(
  work: (circles: CircleService, user: AuthUser) => Promise<T>
) {
  // Outside `toActionResult`, which would swallow the redirect to login.
  const user = await requireUser("/home")
  return toActionResult(() => work(getCircleService(), user))
}

export async function createCircleAction(name: string, newId: string) {
  return run((circles, user) => circles.create(user, name, newId))
}

export async function reorderCirclesAction(circleIds: string[]) {
  return run((circles, user) => circles.reorder(user, circleIds))
}

export async function setCircleColorAction(circleId: string, color: string) {
  return run((circles, user) => circles.setColor(user, circleId, color))
}

export async function setCircleIconAction(circleId: string, icon: string) {
  return run((circles, user) => circles.setIcon(user, circleId, icon))
}

export async function renameCircleAction(circleId: string, name: string) {
  return run((circles, user) => circles.rename(user, circleId, name))
}

export async function deleteCircleAction(
  circleId: string,
  name: string,
  proof: Proof
) {
  return run(async (circles, user) => {
    await circles.delete(user, circleId, name, proof)
    await getAccountService().eraseFiles()
  })
}

export async function inviteAction(
  circleId: string,
  email: string,
  role: string
) {
  return run((circles, user) => circles.invite(user, circleId, email, role))
}

export async function revokeInvitationAction(
  circleId: string,
  invitationId: string
) {
  return run((circles, user) =>
    circles.revokeInvitation(user, circleId, invitationId)
  )
}

export async function acceptInvitationAction(invitationId: string) {
  return run((circles, user) => circles.acceptInvitation(user, invitationId))
}

export async function declineInvitationAction(invitationId: string) {
  return run((circles, user) => circles.declineInvitation(user, invitationId))
}

export async function changeRoleAction(
  circleId: string,
  memberId: string,
  role: string
) {
  return run((circles, user) =>
    circles.changeRole(user, circleId, memberId, role)
  )
}

export async function removeMemberAction(circleId: string, memberId: string) {
  return run((circles, user) => circles.removeMember(user, circleId, memberId))
}

export async function leaveCircleAction(circleId: string) {
  return run((circles, user) => circles.leave(user, circleId))
}

export async function transferOwnershipAction(
  circleId: string,
  memberId: string,
  proof: Proof
) {
  return run((circles, user) =>
    circles.transferOwnership(user, circleId, memberId, proof)
  )
}
