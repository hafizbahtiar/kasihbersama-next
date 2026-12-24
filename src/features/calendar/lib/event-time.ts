import { formatDay } from "../../../shared/lib/format-date.ts"
import { formatHours, formatTime } from "../../shifts/lib/week.ts"
import type { FamilyEvent } from "../types/calendar.ts"

type EventTime = Pick<FamilyEvent, "day" | "startsAt" | "endsOn" | "endsAt">

export function moveDay(day: string, change: (date: Date) => void) {
  const date = new Date(day)
  change(date)
  return date.toISOString().slice(0, 10)
}
export const addDays = (day: string, count: number) =>
  moveDay(day, (date) => date.setUTCDate(date.getUTCDate() + count))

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
