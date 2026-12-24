import type { Metadata } from "next"

import { requireUser } from "@/features/auth/services/session"
import { Calendar } from "@/features/calendar/components/calendar"
import {
  buildCalendar,
  itemDays,
  parsePeriod,
} from "@/features/calendar/lib/calendar"
import { gatherSources } from "@/features/calendar/services/gather"
import { colorsOf } from "@/features/circles/lib/colors"
import { getCircleService } from "@/features/circles/services"
import { getVehicleService } from "@/features/vehicles/services"
import { inMalaysia } from "@/shared/lib/format-date"

export const metadata: Metadata = { title: "Kalendar saya" }

export default async function MyCalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  const user = await requireUser("/calendar")
  const today = inMalaysia(new Date()).day
  const period = parsePeriod(await searchParams, today)
  const days = itemDays(period)
  const circles = await getCircleService().listCircles(user)
  const [sources, ownVehicles] = await Promise.all([
    gatherSources(user, circles, days),
    getVehicleService().listOwn(user),
  ])

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Kalendar saya
        </h1>
        <p className="text-muted-foreground">
          Semua circle anda dan kenderaan anda sendiri, di satu tempat.
        </p>
      </div>
      <Calendar
        key={Object.values(period).join()}
        base="/calendar"
        circles={circles}
        colors={colorsOf(circles)}
        userId={user.id}
        period={period}
        today={today}
        items={buildCalendar({ days, today, sources, ownVehicles })}
      />
    </div>
  )
}
