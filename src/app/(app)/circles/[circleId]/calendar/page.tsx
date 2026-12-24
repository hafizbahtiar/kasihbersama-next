import type { Metadata } from "next"

import { Calendar } from "@/features/calendar/components/calendar"
import {
  buildCalendar,
  daysOf,
  parseDate,
  parseView,
} from "@/features/calendar/lib/calendar"
import { gatherSources } from "@/features/calendar/services/gather"
import { SectionHeading } from "@/features/circles/components/section-heading"
import { circlePath } from "@/features/circles/lib/sections"
import { openSection } from "@/features/circles/services/open-section"
import { inMalaysia } from "@/shared/lib/format-date"

// Not the circle's name: a tab title is easily seen by others.
export const metadata: Metadata = { title: "Kalendar" }

export default async function CalendarPage({
  params,
  searchParams,
}: PageProps<"/circles/[circleId]/calendar">) {
  const [{ circleId }, search] = await Promise.all([params, searchParams])
  const { user, circle } = await openSection(circleId, "calendar")
  const today = inMalaysia(new Date()).day
  const day = parseDate(search.date, today)
  const view = parseView(search.view)
  const days = daysOf(day, view)
  const sources = await gatherSources(user, [circle], days)

  return (
    <>
      <SectionHeading circle={circle} slug="calendar" />
      <Calendar
        key={`${day} ${view}`}
        base={circlePath(circle.id, "calendar")}
        circles={[circle]}
        userId={user.id}
        day={day}
        today={today}
        view={view}
        items={buildCalendar({ days, today, sources })}
      />
    </>
  )
}
