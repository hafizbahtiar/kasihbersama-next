import { addDays, dayName, weekdayOf } from "../../../shared/lib/days.ts"
import type { Task } from "../types/task.ts"

type Rule = Pick<Task, "repeat" | "weekdays" | "repeatFrom">
type Due = Rule & Pick<Task, "dueOn"> & Partial<Pick<Task, "isBill">>

/** Whether the rule lands on this day, whenever the task began. */
export function fallsOn({ repeat, weekdays, repeatFrom }: Rule, day: string) {
  if (!repeat || !repeatFrom) {
    return false
  }
  if (repeat === "weekly") {
    return weekdays?.includes(String(weekdayOf(day))) ?? false
  }
  const [year, month, date] = day.split("-").map(Number)
  const [, startMonth, startDate] = repeatFrom.split("-").map(Number)
  // The 31st is the last day of a shorter month.
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return (
    date === Math.min(startDate, last) &&
    (repeat === "monthly" || month === startMonth)
  )
}

/** The first such day, from `day` on. */
export function firstOn(rule: Rule, day: string) {
  let next = day
  while (!fallsOn(rule, next)) {
    next = addDays(next, 1)
  }
  return next
}

const isSkipped = ({ repeat, isBill }: Due) => repeat === "weekly" && !isBill

/**
 * When it is next due, once done. A missed school run is over, so weekly ones
 * skip to today; a bill still has to be paid. Null if it does not repeat.
 */
export function nextDueOn(task: Due, today: string) {
  if (!task.repeat || !task.dueOn) {
    return null
  }
  const after = addDays(task.dueOn, 1)
  return firstOn(task, isSkipped(task) && after < today ? today : after)
}

/** Due that day, or due again. */
export const isDueOn = (task: Due, day: string, today: string) =>
  task.dueOn !== null &&
  (day === task.dueOn ||
    (day > task.dueOn &&
      (!isSkipped(task) || day >= today) &&
      fallsOn(task, day)))

/** Null when it does not repeat. */
export function describeRepeat({
  repeat,
  weekdays,
}: Pick<Task, "repeat" | "weekdays">) {
  if (repeat !== "weekly") {
    return repeat && (repeat === "monthly" ? "setiap bulan" : "setiap tahun")
  }
  if (weekdays === "1234567") {
    return "setiap hari"
  }
  if (weekdays === "12345") {
    return "setiap Isnin hingga Jumaat"
  }
  const names = [...(weekdays ?? "")].map((weekday) => dayName(Number(weekday)))
  return `setiap ${names.join(", ")}`
}
