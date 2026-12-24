const DATE = new Intl.DateTimeFormat("ms-MY", {
  day: "numeric",
  month: "short",
  year: "numeric",
  // Fixed, so the server and the browser write the same day.
  timeZone: "Asia/Kuala_Lumpur",
})
const DATE_TIME = new Intl.DateTimeFormat("ms-MY", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kuala_Lumpur",
})

export const formatDate = (date: Date) => DATE.format(date)
export const formatDateTime = (date: Date) => DATE_TIME.format(date)

/** For a day in Malaysia as `YYYY-MM-DD`. */
export const formatDay = (day: string) =>
  formatDate(new Date(`${day}T00:00:00+08:00`))

export function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^(19|20)\d\d-\d\d-\d\d$/.test(value)) {
    return false
  }
  const date = new Date(`${value}T00:00:00Z`)
  // 31 February would roll over to March.
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  )
}

/** The day `YYYY-MM-DD` and time `HH:MM` there. UTC+8 all year. */
export function inMalaysia(now: Date) {
  const local = new Date(now.getTime() + 8 * 60 * 60_000).toISOString()
  return { day: local.slice(0, 10), time: local.slice(11, 16) }
}
