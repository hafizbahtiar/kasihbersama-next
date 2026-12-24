import "server-only"

import type { AuthUser } from "@/features/auth/types/auth"
import type { Circle } from "@/features/circles/types/circle"
import { getShiftService } from "@/features/shifts/services"
import { getTaskService } from "@/features/tasks/services"
import { getVehicleService } from "@/features/vehicles/services"

import type { CalendarSource } from "../types/calendar"
import { getEventService } from "."

/**
 * What these circles put in a calendar. Each feature checks the membership.
 *
 * shortcut: about ten queries for each circle, join them once people have
 * more than a handful of circles.
 */
export const gatherSources = (
  user: AuthUser,
  circles: Circle[],
  days: string[]
): Promise<CalendarSource[]> =>
  Promise.all(
    circles.map(async (circle) => {
      const [events, vehicles, tasks, shifts] = await Promise.all([
        getEventService().list(user, circle.id, days[0], days[days.length - 1]),
        getVehicleService().listShared(user, circle.id),
        getTaskService().list(user, circle.id),
        getShiftService().list(user, circle.id),
      ])
      return { circle, events, vehicles, tasks, shifts }
    })
  )
