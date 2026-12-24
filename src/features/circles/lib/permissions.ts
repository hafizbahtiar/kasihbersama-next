import type { CircleRole, InvitableRole } from "../types/circle.ts"

const MANAGES: Record<CircleRole, readonly InvitableRole[]> = {
  owner: ["admin", "caregiver", "viewer"],
  admin: ["caregiver", "viewer"],
  caregiver: [],
  viewer: [],
}

/**
 * The roles someone may give, change and remove. Always below their own, so
 * nobody can raise themselves or touch an equal. Renaming, deleting and handing
 * over the circle belong to the owner alone.
 */
export const managedRoles = (role: CircleRole) => MANAGES[role]

/** Adding, changing and removing the people being cared for. */
export const canManagePersons = (role: CircleRole) =>
  role === "owner" || role === "admin"

/** Adding, taking and finishing tasks and care shifts, being given one, and adding events. */
export const canDoTasks = (role: CircleRole) => role !== "viewer"

export const canManage = (actor: CircleRole, role: unknown) =>
  (MANAGES[actor] as readonly unknown[]).includes(role)
