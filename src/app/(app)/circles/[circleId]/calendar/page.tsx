import type { Metadata } from "next"

import { Calendar } from "@/features/calendar/components/calendar"
import {
  buildCalendar,
  itemDays,
  parsePeriod,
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
  const period = parsePeriod(search, today)
  const days = itemDays(period)
  const sources = await gatherSources(user, [circle], days)

  return (
    <>
      <SectionHeading circle={circle} slug="calendar" />
      <Calendar
        key={Object.values(period).join()}
        base={circlePath(circle.id, "calendar")}
        circles={[circle]}
        userId={user.id}
        period={period}
        today={today}
        items={buildCalendar({ days, today, sources })}
      />
    </>
  )
}
