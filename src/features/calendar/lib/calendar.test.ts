import assert from "node:assert/strict"
import test from "node:test"

import type { ListedTask } from "../../tasks/types/task.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"
import type { CalendarSource, FamilyEvent } from "../types/calendar.ts"
import {
  buildCalendar,
  daysOf,
  itemDays,
  listItems,
  ownerLabel,
  parsePeriod,
  stepDay,
} from "./calendar.ts"

const TODAY = "2026-12-24"

test("months and weeks: their days, and what the address may ask", () => {
  assert.equal(daysOf("2028-02-10", "month").at(-1), "2028-02-29")
  assert.equal(daysOf(TODAY, "month").length, 31)
  // Monday to Sunday, across a new year.
  const week = daysOf("2026-12-31", "week")
  assert.deepEqual([week[0], week[6]], ["2026-12-28", "2027-01-03"])
  assert.deepEqual(daysOf("2027-01-03", "week"), week)

  assert.deepEqual(
    parsePeriod(
      { date: "2027-03-09", range: "week", view: "list", circle: "c" },
      TODAY
    ),
    { day: "2027-03-09", range: "week", view: "list", circleId: "c" }
  )
  for (const wrong of ["2026-02-30", "1999-01-01", "x", ["2027-03-01"], null]) {
    assert.deepEqual(
      parsePeriod(
        { date: wrong, range: wrong, view: wrong, circle: undefined },
        TODAY
      ),
      { day: TODAY, range: "month", view: "grid", circleId: null }
    )
  }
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
    dueAt: null,
    repeat: null,
    weekdays: null,
    repeatFrom: null,
    isBill: false,
    amountSen: null,
    paidOn: null,
    category: null,
    isReceipt: false,
    photoId: null,
    items: null,
    details: null,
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
        endsOn: null,
        endsAt: null,
        place: "Dewan",
        label: null,
        notes: null,
        repeat: null,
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
      {
        ...task,
        id: "clinic",
        title: "Teman ke klinik",
        personId: "p",
        personName: "Mak",
        // Thursdays. That of the 17th was missed, and is the one still open.
        dueOn: "2026-12-17",
        dueAt: "08:00",
        repeat: "weekly",
        weekdays: "4",
        repeatFrom: "2026-12-17",
        status: "late",
      },
    ],
  }
  const days = daysOf(TODAY, "month")
  const items = buildCalendar({ days, today: TODAY, sources: [source] })
  assert.deepEqual(
    items.map(({ day, title, note }) => `${day.slice(-2)} ${title} (${note})`),
    [
      "17 Teman ke klinik (Lewat, 8 pagi, setiap Khamis, untuk Mak, belum ada orang)",
      "24 Cukai jalan tamat: Myvi (WXY 1234, milik Along)",
      "24 Insurans tamat: Myvi (WXY 1234, milik Along)",
      "24 Bayar bil (untuk seluruh keluarga, belum ada orang)",
      "24 Teman ke klinik (8 pagi, setiap Khamis, untuk Mak, belum ada orang)",
      "24 Kenduri (8 malam, Dewan)",
      "31 Teman ke klinik (8 pagi, setiap Khamis, untuk Mak, belum ada orang)",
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
      "Cukai jalan tamat: Myvi (undefined)",
      "Insurans tamat: Myvi (undefined)",
      "Bayar bil (Keluarga)",
      "Sarapan (Mertua)",
      "Teman ke klinik (Keluarga)",
      "Kenduri (Keluarga)",
    ]
  )
})

test("one event in several circles shows once, until they differ", () => {
  const event = (id: string, change: object = {}): FamilyEvent => ({
    id,
    title: "Kenduri",
    day: TODAY,
    startsAt: null,
    endsOn: null,
    endsAt: null,
    place: null,
    label: null,
    notes: null,
    repeat: null,
    createdBy: "along",
    ...change,
  })
  const source = (id: string, events: FamilyEvent[]): CalendarSource => ({
    circle: { id, name: id, role: "owner" },
    events,
    vehicles: [],
    tasks: [],
  })
  const show = (...sources: CalendarSource[]) =>
    buildCalendar({
      days: [TODAY],
      today: TODAY,
      sources,
      ownEvents: [event("mine")],
    }).map((item) => `${item.id}: ${ownerLabel(item)}`)

  assert.deepEqual(show(source("A", [event("a")]), source("B", [event("b")])), [
    "a: A, B",
    "mine: Saya sahaja",
  ])
  for (const other of [{ place: "Dewan" }, { createdBy: "angah" }]) {
    assert.deepEqual(
      show(source("A", [event("a")]), source("B", [event("b", other)])),
      ["a: A", "b: B", "mine: Saya sahaja"]
    )
  }
  // Its maker's account is gone. Made twice in one circle, it was meant.
  const orphan = { createdBy: null }
  assert.equal(
    show(source("A", [event("a", orphan)]), source("B", [event("b", orphan)]))
      .length,
    2
  )
  assert.equal(show(source("A", [event("a"), event("a2")])).length, 3)
})

test("a trip is on each of its days, a late night only on its first", () => {
  const trip: FamilyEvent = {
    id: "trip",
    title: "Balik kampung",
    day: "2026-12-19",
    startsAt: "20:00",
    endsOn: "2026-12-22",
    endsAt: "14:00",
    place: null,
    label: null,
    notes: null,
    repeat: null,
    createdBy: null,
  }
  // The week from Monday 21 December, with the night before it.
  const period = {
    day: "2026-12-21",
    range: "week",
    view: "grid",
    circleId: null,
  } as const
  const build = (event: FamilyEvent) =>
    buildCalendar({
      days: itemDays(period),
      today: TODAY,
      sources: [
        {
          circle: { id: "c", name: "Keluarga", role: "owner" },
          events: [event],
          vehicles: [],
          tasks: [],
        },
      ],
    })
  const items = build(trip)
  assert.deepEqual(
    items.map(({ day, startsAt }) => [day, startsAt]),
    ["2026-12-20", "2026-12-21", "2026-12-22"].map((day) => [day, undefined])
  )
  const rows = listItems(items, daysOf(period.day, "week"))
  assert.deepEqual(
    rows.map(({ note }) => note),
    ["19 Dis 2026, 8 malam hingga 22 Dis 2026, 2 petang"]
  )

  const night = { ...trip, day: "2026-12-20", endsOn: "2026-12-21" }
  assert.deepEqual(
    build({ ...night, endsAt: "01:00" }).map((item) => [
      item.day,
      item.startsAt,
      item.endsAt,
      item.note,
    ]),
    [["2026-12-20", "20:00", "01:00", "8 malam hingga 1 pagi esoknya"]]
  )
  // Past a full day it is spread again, and so are two days without times.
  assert.equal(build({ ...night, endsAt: "21:00" }).length, 2)
  assert.equal(build({ ...night, startsAt: null, endsAt: null }).length, 2)
})

test("a private task says so, and is not shown once done", () => {
  const task = {
    id: "t",
    title: "Bayar cukai",
    dueOn: TODAY,
    dueAt: null,
    repeat: null,
    status: "assigned",
  } as ListedTask
  const items = buildCalendar({
    days: [TODAY],
    today: TODAY,
    sources: [],
    ownTasks: [task, { ...task, id: "done", status: "done" }],
  })
  assert.deepEqual(
    items.map((item) => [item.title, item.note, ownerLabel(item), item.href]),
    [["Bayar cukai", "", "Saya sahaja", "/home?tab=tasks"]]
  )
})

test("a yearly event comes back each year, also on 29 February and past New Year", () => {
  const event: FamilyEvent = {
    id: "e",
    title: "Hari jadi",
    day: "2028-02-29",
    startsAt: null,
    endsOn: null,
    endsAt: null,
    place: null,
    label: "birthday",
    notes: null,
    repeat: "yearly",
    createdBy: null,
  }
  const show = (ownEvents: FamilyEvent[], month: string) =>
    buildCalendar({
      days: daysOf(`${month}-01`, "month"),
      today: TODAY,
      sources: [],
      ownEvents,
    })
  const on = (ownEvents: FamilyEvent[], month: string) =>
    show(ownEvents, month).map(({ day }) => day)
  assert.deepEqual(on([event], "2027-02"), [])
  assert.deepEqual(on([event], "2028-02"), ["2028-02-29"])
  assert.deepEqual(on([event], "2029-02"), ["2029-02-28"])
  assert.deepEqual(on([event], "2032-02"), ["2032-02-29"])
  assert.deepEqual(on([event], "2029-03"), [])

  const trip = { ...event, day: "2026-12-30", endsOn: "2027-01-02" }
  assert.deepEqual(on([trip], "2027-01"), ["2027-01-01", "2027-01-02"])
  assert.deepEqual(on([trip], "2030-12"), ["2030-12-30", "2030-12-31"])
  const items = show([trip], "2031-01")
  const [row, ...rest] = listItems(items, daysOf("2031-01-01", "month"))
  assert.deepEqual(rest, [])
  assert.deepEqual(
    [row.startsOn, row.note, row.refs?.[0].event.day],
    ["2030-12-30", "30 Dis 2030 hingga 2 Jan 2031, setiap tahun", "2026-12-30"]
  )
})
