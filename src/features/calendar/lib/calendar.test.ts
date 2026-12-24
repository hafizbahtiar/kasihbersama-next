import assert from "node:assert/strict"
import test from "node:test"

import type { Vehicle } from "../../vehicles/types/vehicle.ts"
import type { CalendarSource } from "../types/calendar.ts"
import {
  buildCalendar,
  daysOf,
  parseDate,
  parseView,
  stepDay,
} from "./calendar.ts"

const TODAY = "2026-12-24"

test("months and weeks: their days, and what the address may ask", () => {
  assert.equal(daysOf("2028-02-10", "month").at(-1), "2028-02-29")
  assert.equal(daysOf(TODAY, "list").length, 31)
  // Monday to Sunday, across a new year.
  const week = daysOf("2026-12-31", "week")
  assert.deepEqual([week[0], week[6]], ["2026-12-28", "2027-01-03"])
  assert.deepEqual(daysOf("2027-01-03", "week"), week)

  assert.equal(parseDate("2027-03-09", TODAY), "2027-03-09")
  for (const wrong of ["2026-02-30", "1999-01-01", "x", ["2027-03-01"], null]) {
    assert.equal(parseDate(wrong, TODAY), TODAY)
  }
  assert.equal(parseView("week"), "week")
  assert.equal(parseView("x"), "month")
})

test("the arrows go a month or a week, stop on today, and end somewhere", () => {
  // The 31st does not skip February.
  assert.equal(stepDay("2027-01-31", "month", 1, TODAY), "2027-02-01")
  assert.equal(stepDay("2027-01-09", "month", -1, TODAY), TODAY)
  assert.equal(stepDay("2026-12-31", "week", 1, TODAY), "2027-01-04")
  assert.equal(stepDay("2026-12-31", "week", -1, TODAY), TODAY)
  assert.equal(stepDay("2099-12-05", "month", 1, TODAY), undefined)
  assert.equal(stepDay("2000-01-05", "month", -1, TODAY), undefined)
})

test("a month gathers everything with a date", () => {
  const task = {
    id: "t",
    title: "Bayar bil",
    personId: null,
    personName: null,
    dueOn: "2026-12-24",
    assigneeId: null,
    assigneeName: null,
    createdBy: null,
    completedAt: null,
    completedByName: null,
    status: "unassigned" as const,
  }
  const source: CalendarSource = {
    circle: { id: "c", name: "Keluarga", role: "owner" as const },
    events: [
      {
        id: "e",
        title: "Kenduri",
        day: "2026-12-24",
        startsAt: "20:00",
        place: "Dewan",
        createdBy: null,
      },
    ],
    vehicles: [
      {
        id: "v",
        name: "Myvi",
        plate: "WXY 1234",
        ownerName: "Along",
        roadTaxOn: "2026-12-24",
        insuranceOn: "2026-12-24",
        nextServiceOn: "2027-01-01",
      } as Vehicle,
    ],
    tasks: [
      task,
      { ...task, id: "done", status: "done" },
      { ...task, id: "undated", dueOn: null },
    ],
    shifts: [
      {
        id: "s",
        personId: "p",
        personName: "Mak",
        // Thursday: 24 and 31 December are left, 17 is over.
        weekday: 4,
        startsAt: "08:00",
        endsAt: "18:00",
        assigneeId: null,
        assigneeName: null,
        createdBy: null,
      },
    ],
  }
  const days = daysOf(TODAY, "month")
  const items = buildCalendar({ days, today: TODAY, sources: [source] })
  assert.deepEqual(
    items.map(({ day, title, note }) => `${day.slice(-2)} ${title} (${note})`),
    [
      "24 Kenduri (8 malam, Dewan)",
      "24 Cukai jalan tamat: Myvi (WXY 1234, milik Along)",
      "24 Insurans tamat: Myvi (WXY 1234, milik Along)",
      "24 Bayar bil (untuk seluruh keluarga, belum ada orang)",
      "24 Jaga Mak (8 pagi hingga 6 petang, belum ada orang)",
      "31 Jaga Mak (8 pagi hingga 6 petang, belum ada orang)",
    ]
  )
  assert.equal(new Set(items.map(({ id }) => id)).size, items.length)

  // All circles at once: a vehicle shared twice, or one's own, shows once.
  const other = {
    circle: { id: "d", name: "Mertua", role: "viewer" as const },
    events: [
      { ...source.events[0], id: "e2", title: "Sarapan", startsAt: "08:00" },
      { ...source.events[0], id: "e3", title: "Cuti", startsAt: null },
    ],
    vehicles: source.vehicles,
    tasks: [],
    shifts: [],
  }
  const all = buildCalendar({
    days: [TODAY],
    today: TODAY,
    sources: [source, other],
    ownVehicles: source.vehicles,
  })
  assert.deepEqual(
    all.map(({ title, circle }) => `${title} (${circle?.name})`),
    [
      "Cuti (Mertua)",
      "Sarapan (Mertua)",
      "Kenduri (Keluarga)",
      "Cukai jalan tamat: Myvi (undefined)",
      "Insurans tamat: Myvi (undefined)",
      "Bayar bil (Keluarga)",
      "Jaga Mak (Keluarga)",
    ]
  )
})
