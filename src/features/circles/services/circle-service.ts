import type { Mailer } from "../../../infrastructure/mail/mailer.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import { logError } from "../../../shared/lib/log-error.ts"
import { isPlainName, tidyName } from "../../../shared/lib/plain-name.ts"
import { hashToken } from "../../auth/lib/token.ts"
import { parseEmail } from "../../auth/lib/validation.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { canManage, managedRoles } from "../lib/permissions.ts"
import type {
  CircleRepository,
  MemberRef,
} from "../repositories/circle-repository.ts"
import type { CircleDetails, InvitableRole } from "../types/circle.ts"
import { asId, changed, forbidden, mustApply, requireMember } from "./access.ts"

const DAY = 24 * 60 * 60_000
const INVITATION_MS = 14 * DAY

type Dependencies = {
  repository: CircleRepository
  limiter: {
    allow(key: string, limit: number, windowMs: number): Promise<boolean>
  }
  getMailer: () => Mailer
  appUrl: string
}

/**
 * The rules for circles. `user` always comes from the session; everything else
 * comes from the browser and is not trusted.
 */
export class CircleService {
  private readonly deps: Dependencies

  constructor(deps: Dependencies) {
    this.deps = deps
  }

  listCircles(user: AuthUser) {
    return this.deps.repository.listForUser(user.id)
  }

  /** Their email is confirmed: nobody can sign in before that. */
  listReceivedInvitations(user: AuthUser) {
    return this.deps.repository.listInvitationsFor(user.email)
  }

  /** Undefined for outsiders, the same as for a circle that does not exist. */
  async getCircle(
    user: AuthUser,
    rawCircleId: unknown
  ): Promise<CircleDetails | undefined> {
    const { repository } = this.deps
    const circle = await repository.findForUser(asId(rawCircleId), user.id)
    if (!circle) {
      return undefined
    }
    const members = await repository.listMembers(circle.id)
    if (!managedRoles(circle.role).length) {
      return {
        circle,
        members: members.map((member) => ({ ...member, email: undefined })),
        invitations: [],
        events: [],
      }
    }
    const [invitations, events] = await Promise.all([
      repository.listInvitations(circle.id),
      repository.listEvents(circle.id),
    ])
    return { circle, members, invitations, events }
  }

  async create(user: AuthUser, rawName: unknown) {
    const name = parseCircleName(rawName)
    await this.limit(`circle:create:${user.id}`, 10)
    return this.deps.repository.create(name, user.id)
  }

  async rename(user: AuthUser, circleId: unknown, rawName: unknown) {
    const { actor } = await this.asOwner(user, circleId)
    mustApply(
      await this.deps.repository.rename(actor, parseCircleName(rawName))
    )
  }

  async delete(user: AuthUser, circleId: unknown) {
    const { actor, circle } = await this.asOwner(user, circleId)
    mustApply(await this.deps.repository.delete(actor, circle.name))
  }

  /** False when the invitation waits for them but its email was not sent. */
  async invite(
    user: AuthUser,
    circleId: unknown,
    rawEmail: unknown,
    rawRole: unknown
  ) {
    const { repository } = this.deps
    const { actor, circle } = await this.asMember(user, circleId)
    const role = this.managedRole(actor, rawRole)
    const email = parseEmail(rawEmail)
    const members = await repository.listMembers(circle.id)
    if (members.some((member) => member.email === email)) {
      throw new AppError(
        "circle.member.exists",
        "Orang ini sudah menjadi ahli."
      )
    }
    const invitations = await repository.listInvitations(circle.id)
    if (invitations.some((invitation) => invitation.email === email)) {
      throw new AppError(
        "circle.invitation.exists",
        "E-mel ini sudah dijemput. Tarik balik jemputan itu dahulu untuk menukarnya."
      )
    }
    await this.limit(`invite:from:${user.id}`, 30)
    mustApply(
      await repository.invite(actor, {
        email,
        role,
        expiresAt: new Date(Date.now() + INVITATION_MS),
      })
    )
    // Per inbox, across all circles. Skips only the email, or a stranger could
    // use the limit up and keep real invitations away.
    const inbox = `invite:to:${hashToken(email)}`
    if (!(await this.deps.limiter.allow(inbox, 5, DAY))) {
      return false
    }
    try {
      await this.deps.getMailer().send({
        to: email,
        subject: "Jemputan ke circle keluarga",
        heading: "Anda dijemput ke circle keluarga",
        // No circle name or display name: both are free text from a stranger.
        body: `${user.email} menjemput anda berkongsi penjagaan di Kasih Bersama. Log masuk atau daftar dengan alamat e-mel ini untuk menerima atau menolak. Jemputan ini sah selama 14 hari. Jika anda tidak mengenali pengirimnya, abaikan e-mel ini.`,
        action: { label: "Lihat jemputan", url: `${this.deps.appUrl}/home` },
      })
      return true
    } catch (cause) {
      logError("Invitation email:", cause)
      return false
    }
  }

  async revokeInvitation(
    user: AuthUser,
    circleId: unknown,
    invitationId: unknown
  ) {
    const { repository } = this.deps
    const { actor, circle } = await this.asMember(user, circleId)
    const invitation = (await repository.listInvitations(circle.id)).find(
      ({ id }) => id === invitationId
    )
    if (!invitation) {
      throw changed()
    }
    this.managedRole(actor, invitation.role)
    mustApply(await repository.revokeInvitation(actor, invitation))
  }

  /** The id of the circle joined. */
  async acceptInvitation(user: AuthUser, invitationId: unknown) {
    const circleId = await this.deps.repository.acceptInvitation(
      asId(invitationId),
      user
    )
    if (!circleId) {
      throw invitationOver()
    }
    return circleId
  }

  async declineInvitation(user: AuthUser, invitationId: unknown) {
    if (
      !(await this.deps.repository.declineInvitation(asId(invitationId), user))
    ) {
      throw invitationOver()
    }
  }

  async changeRole(
    user: AuthUser,
    circleId: unknown,
    memberId: unknown,
    rawRole: unknown
  ) {
    const { actor } = await this.asMember(user, circleId)
    const target = await this.findMember(actor, memberId)
    this.managedRole(actor, target.role)
    const role = this.managedRole(actor, rawRole)
    if (role !== target.role) {
      mustApply(await this.deps.repository.changeRole(actor, target, role))
    }
  }

  async removeMember(user: AuthUser, circleId: unknown, memberId: unknown) {
    const { actor } = await this.asMember(user, circleId)
    const target = await this.findMember(actor, memberId)
    this.managedRole(actor, target.role)
    mustApply(await this.deps.repository.removeMember(actor, target))
  }

  async leave(user: AuthUser, circleId: unknown) {
    const { actor } = await this.asMember(user, circleId)
    if (actor.role === "owner") {
      throw new AppError(
        "circle.owner.leaving",
        "Serahkan circle ini kepada ahli lain, atau padamkannya, sebelum keluar."
      )
    }
    mustApply(await this.deps.repository.leave(actor))
  }

  async transferOwnership(
    user: AuthUser,
    circleId: unknown,
    memberId: unknown
  ) {
    const { actor } = await this.asOwner(user, circleId)
    const target = await this.findMember(actor, memberId)
    if (target.userId === actor.userId) {
      throw forbidden()
    }
    mustApply(await this.deps.repository.transferOwnership(actor, target))
  }

  private asMember(user: AuthUser, circleId: unknown) {
    return requireMember(this.deps.repository, user, circleId)
  }

  private async asOwner(user: AuthUser, circleId: unknown) {
    const member = await this.asMember(user, circleId)
    if (member.actor.role !== "owner") {
      throw forbidden()
    }
    return member
  }

  private async findMember(actor: MemberRef, userId: unknown) {
    const members = await this.deps.repository.listMembers(actor.circleId)
    const member = members.find((candidate) => candidate.userId === userId)
    if (!member) {
      throw changed()
    }
    return {
      circleId: actor.circleId,
      userId: member.userId,
      role: member.role,
      displayName: member.displayName,
    } satisfies MemberRef
  }

  private managedRole(actor: MemberRef, role: unknown) {
    if (!canManage(actor.role, role)) {
      throw forbidden()
    }
    return role as InvitableRole
  }

  private async limit(key: string, perDay: number) {
    if (!(await this.deps.limiter.allow(key, perDay, DAY))) {
      throw new AppError(
        "rate_limit.exceeded",
        "Had hari ini sudah dicapai. Cuba lagi esok."
      )
    }
  }
}

function parseCircleName(value: unknown) {
  const name = tidyName(typeof value === "string" ? value : "")
  if (!name || name.length > 60 || !isPlainName(name)) {
    throw new AppError(
      "circle.name.invalid",
      "Isi nama circle, tidak lebih 60 aksara dan tanpa simbol khas."
    )
  }
  return name
}

const invitationOver = () =>
  new AppError(
    "circle.invitation.over",
    "Jemputan ini sudah tamat, ditarik balik atau dijawab."
  )
