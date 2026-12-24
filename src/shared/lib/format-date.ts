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
