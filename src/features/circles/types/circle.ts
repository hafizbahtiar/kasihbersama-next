import type { CIRCLE_COLORS } from "../../../infrastructure/database/schema/circle.ts"
import type { IconName } from "../../../shared/lib/icon-names.ts"

export type InvitableRole = "admin" | "caregiver" | "viewer"
export type CircleRole = "owner" | InvitableRole

export type Circle = { id: string; name: string; role: CircleRole }
export type CircleColor = (typeof CIRCLE_COLORS)[number]
export type CircleSummary = Circle & {
  memberCount: number
  /** What the reader picked for themself. */
  color: CircleColor | null
  icon: IconName | null
}

export type CircleMember = {
  userId: string
  displayName: string
  avatarId: string | null
  /** Left out for members who do not manage others. */
  email?: string
  role: CircleRole
  joinedAt: Date
}

export type CircleInvitation = {
  id: string
  email: string
  role: InvitableRole
  expiresAt: Date
}

/** The same invitation, as the invited person sees it. */
export type ReceivedInvitation = {
  id: string
  circleName: string
  invitedBy: string | null
  role: InvitableRole
  expiresAt: Date
}

export type CircleAction =
  | "created"
  | "renamed"
  | "deleted"
  | "invited"
  | "invitation_revoked"
  | "invitation_declined"
  | "joined"
  | "role_changed"
  | "removed"
  | "left"
  | "ownership_transferred"
  | "person_added"
  | "person_updated"
  | "person_removed"
  | "task_added"
  | "task_updated"
  | "task_taken"
  | "task_completed"
  | "task_reopened"
  | "task_removed"
  | "event_added"
  | "event_updated"
  | "event_removed"
  | "receipt_added"
  | "receipt_updated"
  | "receipt_removed"

export type CircleEvent = {
  id: string
  actorName: string | null
  action: CircleAction
  subject: string
  fromRole: CircleRole | null
  toRole: CircleRole | null
  createdAt: Date
}

export type CircleDetails = {
  circle: Circle
  members: CircleMember[]
}
