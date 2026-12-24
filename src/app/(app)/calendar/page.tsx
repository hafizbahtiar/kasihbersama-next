import type { Metadata } from "next"
import { cookies } from "next/headers"

import { requireUser } from "@/features/auth/services/session"
import { Calendar } from "@/features/calendar/components/calendar"
import {
  buildCalendar,
  itemDays,
  parsePeriod,
} from "@/features/calendar/lib/calendar"
import {
  holidayItems,
  HOLIDAYS_COOKIE,
  parseHolidayPick,
} from "@/features/calendar/lib/holidays"
import { getEventService } from "@/features/calendar/services"
import { gatherSources } from "@/features/calendar/services/gather"
import { colorsOf } from "@/features/circles/lib/colors"
import { getCircleService } from "@/features/circles/services"
import { getAddressService } from "@/features/profile/services"
import { getPersonalTaskService } from "@/features/tasks/services"
import { getVehicleService } from "@/features/vehicles/services"
import { inMalaysia } from "@/shared/lib/format-date"

export const metadata: Metadata = { title: "Kalendar saya" }

export default async function MyCalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  const user = await requireUser("/calendar")
  const today = inMalaysia(new Date()).day
  const circles = await getCircleService().listCircles(user)
  const asked = parsePeriod(await searchParams, today)
  const shown = circles.find(({ id }) => id === asked.circleId)
  const period = { ...asked, circleId: shown?.id ?? null }
  const days = itemDays(period)
  const [sources, ownVehicles, ownEvents, ownTasks, addresses, jar] =
    await Promise.all([
      gatherSources(user, shown ? [shown] : circles, days),
      shown ? [] : getVehicleService().listOwn(user),
      shown
        ? []
        : getEventService().listOwn(user, days[0], days[days.length - 1]),
      shown ? [] : getPersonalTaskService().list(user),
      getAddressService().list(user),
      cookies(),
    ])
  const holidayPick = parseHolidayPick(
    jar.get(HOLIDAYS_COOKIE)?.value,
    addresses[0]?.state
  )

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Kalendar saya
        </h1>
        <p className="text-muted-foreground">
          Semua circle, kenderaan, acara dan tugasan anda sendiri, di satu
          tempat.
        </p>
      </div>
      <Calendar
        key={Object.values(period).join()}
        circles={circles}
        colors={colorsOf(circles)}
        userId={user.id}
        period={period}
        today={today}
        holidayPick={holidayPick}
        items={buildCalendar({
          days,
          today,
          sources,
          ownVehicles,
          ownEvents,
          ownTasks,
          holidays: holidayItems(holidayPick, days),
        })}
      />
    </div>
  )
}
