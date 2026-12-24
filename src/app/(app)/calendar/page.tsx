import type { Metadata } from "next"

import { requireUser } from "@/features/auth/services/session"
import { Calendar } from "@/features/calendar/components/calendar"
import {
  buildCalendar,
  daysOf,
  parseDate,
  parseView,
} from "@/features/calendar/lib/calendar"
import { gatherSources } from "@/features/calendar/services/gather"
import { getCircleService } from "@/features/circles/services"
import { getVehicleService } from "@/features/vehicles/services"
import { inMalaysia } from "@/shared/lib/format-date"

export const metadata: Metadata = { title: "Kalendar saya" }

export default async function MyCalendarPage({
  searchParams,
}: PageProps<"/calendar">) {
  const user = await requireUser("/calendar")
  const search = await searchParams
  const today = inMalaysia(new Date()).day
  const day = parseDate(search.date, today)
  const view = parseView(search.view)
  const days = daysOf(day, view)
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
        key={`${day} ${view}`}
        base="/calendar"
        circles={circles}
        isAll
        userId={user.id}
        day={day}
        today={today}
        view={view}
        items={buildCalendar({ days, today, sources, ownVehicles })}
      />
    </div>
  )
}
