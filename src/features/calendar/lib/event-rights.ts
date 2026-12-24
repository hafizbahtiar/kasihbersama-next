import { canDoTasks, canManagePersons } from "../../circles/lib/permissions.ts"
import type { EventRef } from "../types/calendar.ts"

/** Their own, or in a circle where they may. The service checks it again. */
export const canEdit = ({ circle }: EventRef) =>
  !circle || canDoTasks(circle.role)

export const canRemove = ({ circle, event }: EventRef, userId: string) =>
  !circle ||
  (canDoTasks(circle.role) &&
    (event.createdBy === userId || canManagePersons(circle.role)))
