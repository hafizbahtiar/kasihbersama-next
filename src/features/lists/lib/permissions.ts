import { canManagePersons } from "../../circles/lib/permissions.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import type { FamilyList } from "../types/list.ts"

/** Whoever created it, the circle's owner or an admin. */
export const canRemoveList = (
  role: CircleRole,
  userId: string,
  list: Pick<FamilyList, "createdBy">
) => canManagePersons(role) || list.createdBy === userId
