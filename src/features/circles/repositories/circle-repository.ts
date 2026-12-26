import type { IconName } from "../../../shared/lib/icon-names.ts"
import type {
  Circle,
  CircleColor,
  CircleEvent,
  CircleInvitation,
  CircleMember,
  CircleRole,
  CircleSummary,
  InvitableRole,
  ReceivedInvitation,
} from "../types/circle.ts"

/** Someone as they were when the service checked them. */
export type MemberRef = {
  circleId: string
  userId: string
  role: CircleRole
  displayName: string
}

type Invitee = { id: string; email: string; displayName: string }

/**
 * Every change answers false, and does nothing, when a role it relied on changed
 * after the service checked it, or when the circle was deleted.
 */
export interface CircleRepository {
  /** In the order they chose, then by name. */
  listForUser(userId: string): Promise<CircleSummary[]>
  /** Only their own list. Circles they are not in are ignored. */
  reorder(userId: string, circleIds: string[]): Promise<void>
  /** Only how they see it. Does nothing in a circle they are not in. */
  /** How one member marks the circle for themself. */
  setMark(
    userId: string,
    circleId: string,
    mark: { color: CircleColor } | { icon: IconName }
  ): Promise<void>
  /** Undefined for outsiders and deleted circles alike. */
  findForUser(circleId: string, userId: string): Promise<Circle | undefined>
  listMembers(circleId: string): Promise<Required<CircleMember>[]>
  listInvitations(circleId: string): Promise<CircleInvitation[]>
  listEvents(circleId: string): Promise<CircleEvent[]>
  listInvitationsFor(email: string): Promise<ReceivedInvitation[]>

  /** Undefined when they are in `maxCircles` already. */
  create(
    name: string,
    ownerId: string,
    maxCircles: number,
    /** As in `TaskRepository`. */
    id?: string
  ): Promise<string | undefined>
  rename(actor: MemberRef, name: string): Promise<boolean>
  /** Erases every row of it, and notes that its pictures are still stored. */
  delete(actor: MemberRef): Promise<boolean>

  invite(
    actor: MemberRef,
    invitation: { email: string; role: InvitableRole; expiresAt: Date }
  ): Promise<boolean>
  revokeInvitation(
    actor: MemberRef,
    invitation: CircleInvitation
  ): Promise<boolean>
  /**
   * The circle joined, or undefined when the invitation is not theirs or over,
   * or they are in `maxCircles` already.
   */
  acceptInvitation(
    id: string,
    user: Invitee,
    maxCircles: number
  ): Promise<string | undefined>
  declineInvitation(id: string, user: Invitee): Promise<boolean>

  changeRole(
    actor: MemberRef,
    target: MemberRef,
    role: InvitableRole
  ): Promise<boolean>
  removeMember(actor: MemberRef, target: MemberRef): Promise<boolean>
  leave(member: MemberRef): Promise<boolean>
  /** The old owner becomes an admin. */
  transferOwnership(owner: MemberRef, target: MemberRef): Promise<boolean>
}
