import assert from "node:assert/strict"
import test from "node:test"

import type { CalendarItem } from "../types/calendar.ts"
import { blocksOf } from "./week-grid.ts"

const item = (id: string, startsAt?: string, endsAt?: string) =>
  ({ id, day: "2026-12-31", startsAt, endsAt }) as CalendarItem
const show = (items: CalendarItem[], day = "2026-12-31") =>
  blocksOf(items, day).map(
    ({ item: { id }, start, end, lane, lanes }) =>
      `${id} ${start}-${end} ${lane + 1}/${lanes}`
  )

test("only what overlaps shares the width", () => {
  assert.deepEqual(
    show([
      item("whole day"),
      item("late", "20:00"),
      item("b", "09:00"),
      item("a", "08:00", "18:00"),
      item("c", "10:00", "10:05"),
      item("d", "18:00", "19:00"),
    ]),
    [
      "a 480-1080 1/2",
      "b 540-600 2/2",
      // Takes the place `b` left, and is long enough to press.
      "c 600-630 2/2",
      "d 1080-1140 1/1",
      "late 1200-1260 1/1",
    ]
  )
})

test("a night goes on the next morning, also into a new year", () => {
  const night = [item("n", "20:00", "07:30")]
  assert.deepEqual(show(night), ["n 1200-1440 1/1"])
  assert.deepEqual(show(night, "2027-01-01"), ["n 0-450 1/1"])
  assert.deepEqual(show(night, "2027-01-02"), [])
  // Until midnight, nothing is left for the next day.
  assert.deepEqual(show([item("m", "20:00", "00:00")], "2027-01-01"), [])
  // Nothing leaves the bottom of the day.
  assert.deepEqual(show([item("x", "23:50")]), ["x 1410-1440 1/1"])
})
