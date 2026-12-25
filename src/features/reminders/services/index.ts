import "server-only"

import type { AuthUser } from "@/features/auth/types/auth"
import { getEventService } from "@/features/calendar/services"
import { colorsOf } from "@/features/circles/lib/colors"
import type { CircleSummary } from "@/features/circles/types/circle"
import {
  getPersonalTaskService,
  getTaskService,
} from "@/features/tasks/services"
import { getVehicleService } from "@/features/vehicles/services"
import { inMalaysia } from "@/shared/lib/format-date"

import { buildReminders, reminderDays } from "../lib/reminders"

/** Each feature checks what the reader may see. `circles` are their own. */
export async function gatherReminders(
  user: AuthUser,
  circles: CircleSummary[]
) {
  const now = new Date()
  const [from, , to] = reminderDays(inMalaysia(now).day)
  const [sources, ownTasks, ownEvents, ownVehicles] = await Promise.all([
    // shortcut: two features for each circle, which the plan keeps to a few.
    Promise.all(
      circles.map(async (circle) => {
        const [tasks, events] = await Promise.all([
          getTaskService().list(user, circle.id),
          getEventService().list(user, circle.id, from, to),
        ])
        return { circle, tasks, events }
      })
    ),
    getPersonalTaskService().list(user),
    getEventService().listOwn(user, from, to),
    getVehicleService().listOwn(user),
  ])
  return buildReminders({
    now,
    userId: user.id,
    sources,
    colors: colorsOf(circles),
    ownTasks,
    ownEvents,
    ownVehicles,
  })
}
