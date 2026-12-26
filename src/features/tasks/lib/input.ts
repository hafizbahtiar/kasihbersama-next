import { AppError } from "../../../shared/lib/app-error.ts"
import { inMalaysia, isDay } from "../../../shared/lib/format-date.ts"
import { parseSen } from "../../../shared/lib/parse-number.ts"
import type { Payment, Repeat, Task } from "../types/task.ts"
import {
  type Category,
  categoryLabel,
  isBusinessCategory,
  isCategory,
} from "./categories.ts"
import { parseDetails } from "./receipt-details.ts"
import { parseItems } from "./receipt-items.ts"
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

/** Without a date nobody would be reminded of it, so a bill needs one. */
export function parseBill(
  fields: Record<string, unknown>,
  dueOn: string | null,
  isBusiness = false
): Pick<Task, "isBill" | "amountSen" | "category"> {
  if (fields.isBill !== true) {
    return { isBill: false, amountSen: null, category: null }
  }
  if (!dueOn) {
    throw new AppError(
      "task.bill.date",
      "Pilih tarikh bil ini perlu dibayar, supaya ia boleh diingatkan."
    )
  }
  // Nothing typed, or "0": not known yet.
  return {
    isBill: true,
    amountSen: parseSen(fields.amount, "task.amount.invalid") || null,
    category: parseCategory(fields.category, isBusiness),
  }
}

/** `title`: the shop, or what it was for. Without one, its type says enough. */
export function parseReceipt(raw: unknown, isBusiness = false) {
  const {
    title,
    category: value,
    items,
    details,
  } = (raw ?? {}) as Record<string, unknown>
  const category = parseCategory(value, isBusiness)
  return {
    ...parsePayment(raw),
    category,
    items: parseItems(items),
    details: parseDetails(details),
    title: asText(title).trim() ? parseTitle(title) : categoryLabel(category),
  }
}

function parseCategory(value: unknown, isBusiness: boolean): Category {
  const isKnown = isBusiness ? isBusinessCategory : isCategory
  if (!isKnown(value)) {
    throw new AppError("task.category.invalid", "Pilih jenis yang betul.")
  }
  return value
}

/** Its picture is stored apart: see `ReceiptPhotos`. */
export function parsePayment(raw: unknown): Omit<Payment, "photoId"> {
  const { amount, paidOn } = (raw ?? {}) as Record<string, unknown>
  const amountSen = parseSen(amount, "task.amount.invalid")
  if (!amountSen) {
    throw new AppError("task.amount.invalid", "Isi jumlah yang dibayar.")
  }
  const day = parseDay(paidOn ?? null)
  if (!day || day > inMalaysia(new Date()).day) {
    throw new AppError(
      "task.paid_on.invalid",
      "Pilih tarikh bayar, tidak lewat daripada hari ini."
    )
  }
  return { amountSen, paidOn: day }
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
