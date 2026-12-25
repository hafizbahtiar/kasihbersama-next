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

import { buildReminders, monthToAsk, reminderDays } from "../lib/reminders"

/** Each feature checks what the reader may see. `circles` are their own. */
export async function gatherReminders(
  user: AuthUser,
  circles: CircleSummary[]
) {
  const now = new Date()
  const { day: today } = inMalaysia(now)
  const [from, , to] = reminderDays(today)
  const month = monthToAsk(today)
  const [sources, ownTasks, ownEvents, ownVehicles, ownReceipts] =
    await Promise.all([
      // shortcut: two features for each circle, which the plan keeps to a few.
      Promise.all(
        circles.map(async (circle) => {
          const [tasks, events, receipts] = await Promise.all([
            getTaskService().listOpen(user, circle.id),
            getEventService().list(user, circle.id, from, to),
            month ? getTaskService().listPayments(user, circle.id, month) : [],
          ])
          return { circle, tasks, events, receipts }
        })
      ),
      getPersonalTaskService().listOpen(user),
      getEventService().listOwn(user, from, to),
      getVehicleService().listOwn(user),
      month ? getPersonalTaskService().listPayments(user, month) : [],
    ])
  return buildReminders({
    now,
    userId: user.id,
    sources,
    colors: colorsOf(circles),
    ownTasks,
    ownEvents,
    ownVehicles,
    receipts: [
      ...ownReceipts.map((receipt) => ({ receipt })),
      ...sources.flatMap(({ circle, receipts }) =>
        receipts.map((receipt) => ({ circle, receipt }))
      ),
    ],
  })
}
