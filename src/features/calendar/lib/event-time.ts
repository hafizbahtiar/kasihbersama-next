import { formatDay } from "../../../shared/lib/format-date.ts"
import { addDays, formatHours, formatTime } from "../../../shared/lib/days.ts"
import type { FamilyEvent } from "../types/calendar.ts"

/** The same date in another year. 29 February is the 28th in a shorter one. */
export function dateInYear(day: string, year: number) {
  const [, month, date] = day.split("-").map(Number)
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return `${year}${day.slice(4, 8)}${String(Math.min(date, last)).padStart(2, "0")}`
}

/** `event` itself, or each year's when it repeats, if any of it is on `days`. */
export function datesOf<E extends EventTime & Pick<FamilyEvent, "repeat">>(
  event: E,
  days: string[]
): E[] {
  const { day, endsOn, repeat } = event
  if (!repeat) {
    return [event]
  }
  const [first, last] = [days[0], days[days.length - 1]]
  const length = endsOn
    ? (Date.parse(endsOn) - Date.parse(day)) / 86_400_000
    : 0
  // Also the year before: it may go on past New Year.
  const from = Number(first.slice(0, 4)) - 1
  const count = Number(last.slice(0, 4)) - from + 1
  return Array.from({ length: count }, (_, at) => {
    const start = dateInYear(day, from + at)
    return { ...event, day: start, endsOn: endsOn && addDays(start, length) }
  }).filter(
    (date) =>
      date.day >= day && date.day <= last && (date.endsOn ?? date.day) >= first
  )
}

type EventTime = Pick<FamilyEvent, "day" | "startsAt" | "endsOn" | "endsAt">

/**
 * Over several days. An evening that ends after midnight is not: it still
 * belongs to the day it began.
 */
export const isSpread = ({ day, startsAt, endsOn, endsAt }: EventTime) =>
  endsOn !== null &&
  !(startsAt && endsAt && endsAt <= startsAt && endsOn === addDays(day, 1))

/** With its days when there are several. Null for one whole day. */
export function formatEventTime(event: EventTime) {
  const { day, startsAt, endsOn, endsAt } = event
  if (endsOn && isSpread(event)) {
    const moment = (on: string, time: string | null) =>
      time ? `${formatDay(on)}, ${formatTime(time)}` : formatDay(on)
    return `${moment(day, startsAt)} hingga ${moment(endsOn, endsAt)}`
  }
  if (!startsAt) {
    return null
  }
  return endsAt ? formatHours({ startsAt, endsAt }) : formatTime(startsAt)
}
