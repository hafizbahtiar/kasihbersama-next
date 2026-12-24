import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia, isDay } from "../../../shared/lib/format-date.ts"
import type { Repeat, Task } from "../types/task.ts"
import { firstOn } from "./repeat.ts"

export type WhenFields = Pick<
  Task,
  "dueOn" | "dueAt" | "repeat" | "weekdays" | "repeatFrom"
>

const asText = (value: unknown) => (typeof value === "string" ? value : "")

export function parseTitle(value: unknown) {
  // Invisible and direction-changing characters go; emoji and symbols stay.
  const title = asText(value)
    .replace(/[\s\p{C}]+/gu, " ")
    .trim()
  if (!title || title.length > 200) {
    throw new AppError(
      "task.title.invalid",
      "Isi tajuk tugasan, tidak lebih 200 aksara."
    )
  }
  return title
}

/** The date, time and repeat, which only make sense together. */
export function parseWhen(
  fields: Record<string, unknown>,
  before?: Task
): WhenFields {
  const repeat = parseRepeat(fields.repeat)
  const weekdays = repeat === "weekly" ? parseWeekdays(fields.weekdays) : null
  const dueAt = parseTime(fields.dueAt)
  let dueOn = parseDay(fields.dueOn)
  if (repeat === "weekly") {
    const from = dueOn ?? inMalaysia(new Date()).day
    dueOn = firstOn({ repeat, weekdays, repeatFrom: from }, from)
  }
  if (!dueOn && (repeat || dueAt)) {
    throw new AppError(
      "task.date.required",
      repeat ? "Pilih tarikh pertama." : "Pilih tarikh untuk masa itu."
    )
  }
  const isSameRule = repeat === before?.repeat && dueOn === before?.dueOn
  return {
    dueOn,
    dueAt,
    repeat,
    weekdays,
    // Kept, or a bill of the 31st would become one of 28 February.
    repeatFrom: repeat && (isSameRule ? before.repeatFrom : dueOn),
  }
}

function parseRepeat(value: unknown): Repeat | null {
  if (
    value === null ||
    value === "weekly" ||
    value === "monthly" ||
    value === "yearly"
  ) {
    return value
  }
  throw new AppError("task.repeat.invalid", "Pilih ulangan yang betul.")
}

function parseWeekdays(value: unknown) {
  const weekdays = [...new Set(asText(value))].sort().join("")
  if (!/^[1-7]+$/.test(weekdays)) {
    throw new AppError(
      "task.weekdays.invalid",
      "Pilih sekurang-kurangnya satu hari."
    )
  }
  return weekdays
}

function parseTime(value: unknown) {
  if (value === null) {
    return null
  }
  const time = asText(value)
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) {
    throw new AppError("task.time.invalid", "Isi masa yang betul.")
  }
  return time
}

function parseDay(value: unknown) {
  if (value === null) {
    return null
  }
  if (!isDay(value) || value < "2000") {
    throw new AppError("task.date.invalid", "Pilih tarikh yang betul.")
  }
  return value
}
