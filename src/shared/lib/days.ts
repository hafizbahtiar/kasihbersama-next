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

/** 1 is Monday, 7 is Sunday. */
export const weekdayOf = (day: string) => new Date(day).getUTCDay() || 7

/** Days are `YYYY-MM-DD`. */
export function moveDay(day: string, change: (date: Date) => void) {
  const date = new Date(day)
  change(date)
  return date.toISOString().slice(0, 10)
}
export const addDays = (day: string, count: number) =>
  moveDay(day, (date) => date.setUTCDate(date.getUTCDate() + count))

/** `HH:MM`, as people say it. */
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

/** Ends the next day if `endsAt` is not later. */
export const formatHours = ({
  startsAt,
  endsAt,
}: {
  startsAt: string
  endsAt: string
}) =>
  `${formatTime(startsAt)} hingga ${formatTime(endsAt)}${
    endsAt <= startsAt ? " esoknya" : ""
  }`
