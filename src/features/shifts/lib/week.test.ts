import assert from "node:assert/strict"
import test from "node:test"

import { isForToday } from "./week.ts"

test("today's shifts include last night's until it is over", () => {
  // Thursday 24 December, 07:00 in Malaysia, still Wednesday in UTC.
  const early = new Date("2026-12-23T23:00:00Z")
  const later = new Date("2026-12-23T23:30:00Z")
  const shift = (weekday: number, startsAt: string, endsAt: string) => ({
    weekday,
    startsAt,
    endsAt,
  })
  assert.ok(isForToday(shift(4, "20:00", "22:00"), early))
  assert.ok(isForToday(shift(3, "20:00", "07:30"), early))
  assert.ok(!isForToday(shift(3, "20:00", "07:30"), later))
  assert.ok(!isForToday(shift(3, "08:00", "18:00"), early))
  assert.ok(!isForToday(shift(5, "08:00", "18:00"), early))
  // On a Monday, last night was Sunday.
  const monday = new Date("2026-12-27T20:00:00Z")
  assert.ok(isForToday(shift(7, "22:00", "06:00"), monday))
})
