import assert from "node:assert/strict"
import test from "node:test"

import { isDay } from "../../../shared/lib/format-date.ts"
import { STATES } from "../../system/lib/address.ts"
import { daysOf } from "./calendar.ts"
import {
  ALL_STATES,
  holidayItems,
  NATIONWIDE,
  NO_HOLIDAYS,
  parseHolidayPick,
  unknownYears,
} from "./holidays.ts"
import { PUBLIC_HOLIDAYS } from "./public-holidays.ts"

const yearDays = (year: number) =>
  Array.from({ length: 12 }, (_, month) =>
    daysOf(`${year}-${String(month + 1).padStart(2, "0")}-01`, "month")
  ).flat()
const names = (pick: string, day: string) =>
  holidayItems(pick, [day]).map(({ title }) => title)

test("every date and state is real, and in order", () => {
  for (const [year, holidays] of Object.entries(PUBLIC_HOLIDAYS)) {
    holidays.forEach(({ date, only = [], except = [] }, at) => {
      assert.ok(isDay(date) && date.startsWith(year), date)
      assert.ok(at === 0 || date >= holidays[at - 1].date, date)
      for (const state of [...only, ...except]) {
        assert.ok(STATES.includes(state), state)
      }
    })
  }
})

test("each state has as many as the ticks in its column of the PDF", () => {
  const count = (year: number) =>
    STATES.map(
      (state) =>
        holidayItems(state, yearDays(year)).filter(
          ({ isWorkday }) => !isWorkday
        ).length
    )
  // In the order of STATES, from Johor to Putrajaya.
  assert.deepEqual(
    count(2026),
    [18, 18, 19, 18, 18, 18, 18, 18, 19, 20, 19, 18, 20, 18, 19, 18]
  )
  assert.deepEqual(
    count(2027),
    [18, 19, 19, 18, 19, 18, 18, 19, 19, 20, 19, 18, 21, 18, 19, 18]
  )
})

test("a state's own days show only there", () => {
  assert.deepEqual(names("Selangor", "2026-12-11"), [
    "Hari Keputeraan Sultan Selangor",
  ])
  assert.deepEqual(names("Johor", "2026-12-11"), [])
  assert.deepEqual(names(NATIONWIDE, "2026-12-11"), [])
  assert.deepEqual(names(NATIONWIDE, "2026-12-25"), ["Hari Krismas"])
  assert.deepEqual(names(NO_HOLIDAYS, "2026-12-25"), [])
  assert.deepEqual(unknownYears(["2027-12-31", "2028-01-01"]), [2028])
})

test("the pick: theirs, else where they live, and nothing made up", () => {
  assert.equal(parseHolidayPick("Sabah", "Johor"), "Sabah")
  assert.equal(parseHolidayPick(undefined, "Johor"), "Johor")
  assert.equal(parseHolidayPick("<x>", undefined), ALL_STATES)
})

test("nothing is left out until a state is picked", () => {
  for (const [year, holidays] of Object.entries(PUBLIC_HOLIDAYS)) {
    const shown = holidayItems(ALL_STATES, yearDays(Number(year)))
    assert.equal(shown.length, holidays.length)
  }
  const [newYear] = holidayItems(ALL_STATES, ["2026-01-01"])
  assert.match(newYear.note, /kecuali Johor/)
})

test("a festival shows everywhere, but as a workday where it is one", () => {
  const [newYear] = holidayItems("Johor", ["2026-01-01"])
  assert.equal(newYear.isWorkday, true)
  assert.match(newYear.note, /^Bukan cuti umum di Johor/)
  assert.equal(holidayItems("Selangor", ["2026-01-01"])[0].isWorkday, false)
  assert.deepEqual(names("Selangor", "2026-02-19"), ["Awal Ramadan"])
})
