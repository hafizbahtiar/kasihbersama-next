import { inMalaysia } from "../../../shared/lib/format-date.ts"
import type { Shift } from "../types/shift.ts"

export const WEEKDAYS = [
  "Isnin",
  "Selasa",
  "Rabu",
  "Khamis",
  "Jumaat",
  "Sabtu",
  "Ahad",
].map((name, index) => ({ weekday: index + 1, name }))

export const dayName = (weekday: number) => WEEKDAYS[weekday - 1].name

export function formatTime(time: string) {
  const [hour, minute] = time.split(":")
  const h = Number(hour)
  const part =
    h === 0
      ? "tengah malam"
      : h < 12
        ? "pagi"
        : h < 14
          ? "tengah hari"
          : h < 19
            ? "petang"
            : "malam"
  return `${h % 12 || 12}${minute === "00" ? "" : `:${minute}`} ${part}`
}

export const formatHours = ({
  startsAt,
  endsAt,
}: Pick<Shift, "startsAt" | "endsAt">) =>
  `${formatTime(startsAt)} hingga ${formatTime(endsAt)}${
    endsAt <= startsAt ? " esoknya" : ""
  }`

/** Starts today, or started last night and is not over yet. */
export function isForToday(
  { weekday, startsAt, endsAt }: Pick<Shift, "weekday" | "startsAt" | "endsAt">,
  now: Date
) {
  const { day, time } = inMalaysia(now)
  const today = new Date(day).getUTCDay() || 7
  const yesterday = today === 1 ? 7 : today - 1
  return (
    weekday === today ||
    (weekday === yesterday && endsAt <= startsAt && time < endsAt)
  )
}
