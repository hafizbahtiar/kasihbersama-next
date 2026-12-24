import { STATES } from "../../system/lib/address.ts"
import type { CalendarItem } from "../types/calendar.ts"
import { PUBLIC_HOLIDAYS, type PublicHoliday } from "./public-holidays.ts"

/** Read on the server, so the page arrives with the right days. */
export const HOLIDAYS_COOKIE = "holidays"
/** Every state's, those everywhere in the country, or none. Otherwise a state. */
export const ALL_STATES = "all"
export const NATIONWIDE = "nationwide"
export const NO_HOLIDAYS = "none"

/** Anyone can edit a cookie. Without a pick, the state they live in. */
export const parseHolidayPick = (
  value: string | undefined,
  homeState: string | undefined
) =>
  [ALL_STATES, NATIONWIDE, NO_HOLIDAYS, ...STATES].find(
    (pick) => pick === value
  ) ??
  homeState ??
  ALL_STATES

/** Kept all over the country, also where they are not a day off. */
const OBSERVED = new Set([
  "Tahun Baharu",
  "Israk dan Mikraj",
  "Hari Thaipusam",
  "Awal Ramadan",
  "Hari Nuzul Al-Quran",
  "Good Friday",
  "Hari Arafah",
  "Pesta Kaamatan (Pesta Menuai)",
  "Perayaan Hari Gawai Dayak",
  "Hari Deepavali",
  "Christmas Eve",
])

const isOff = ({ only, except }: PublicHoliday, pick: string) =>
  pick === ALL_STATES ||
  (pick === NATIONWIDE
    ? !only && !except
    : (only?.includes(pick) ?? true) && !except?.includes(pick))

const whereOf = ({ only, except }: PublicHoliday) =>
  only
    ? only.join(", ")
    : except
      ? `Seluruh Malaysia kecuali ${except.join(", ")}`
      : "Seluruh Malaysia"

export function holidayItems(pick: string, days: string[]): CalendarItem[] {
  if (pick === NO_HOLIDAYS) {
    return []
  }
  return yearsOf(days)
    .flatMap((year) => PUBLIC_HOLIDAYS[year] ?? [])
    .filter(
      (holiday) =>
        days.includes(holiday.date) &&
        (isOff(holiday, pick) ||
          (pick !== NATIONWIDE && OBSERVED.has(holiday.name)))
    )
    .map((holiday) => {
      const isWorkday = !isOff(holiday, pick)
      return {
        id: `${holiday.date} ${holiday.name}`,
        kind: "holiday",
        day: holiday.date,
        title: holiday.name,
        isWorkday,
        note: [
          isWorkday && `Bukan cuti umum di ${pick}`,
          `${isWorkday ? "Cuti di: " : ""}${whereOf(holiday)}`,
          holiday.tentative && "Tertakluk kepada perubahan",
        ]
          .filter(Boolean)
          .join(". "),
      }
    })
}

/** The years whose holidays are not known here. */
export const unknownYears = (days: string[]) =>
  yearsOf(days).filter((year) => !PUBLIC_HOLIDAYS[year])

const yearsOf = (days: string[]) => [
  ...new Set(days.map((day) => Number(day.slice(0, 4)))),
]
