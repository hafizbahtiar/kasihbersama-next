import assert from "node:assert/strict"
import test from "node:test"

import type { FamilyEvent } from "../../calendar/types/calendar.ts"
import type { CircleRole } from "../../circles/types/circle.ts"
import type { ListedTask, Task } from "../../tasks/types/task.ts"
import type { Vehicle } from "../../vehicles/types/vehicle.ts"
import {
  buildReminders,
  monthToAsk,
  msToTomorrow,
  urgentCount,
} from "./reminders.ts"

/** Friday 25 December 2026, 3 in the afternoon in Malaysia. */
const NOW = new Date("2026-12-25T07:00:00Z")

const task = (id: string, change: Partial<ListedTask> = {}) =>
  ({
    id,
    title: id,
    dueOn: "2026-12-25",
    dueAt: null,
    assigneeId: "me",
    status: "assigned",
    ...change,
  }) as ListedTask
const event = (id: string, change: Partial<FamilyEvent> = {}): FamilyEvent => ({
  id,
  title: id,
  day: "2026-12-25",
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
const vehicle = (change: Partial<Vehicle>) =>
  ({
    id: "v",
    name: "Myvi",
    roadTaxOn: null,
    insuranceOn: null,
    nextServiceOn: null,
    ...change,
  }) as Vehicle

const build = (
  given: Partial<Parameters<typeof buildReminders>[0]>,
  now = NOW
) =>
  buildReminders({
    now,
    userId: "me",
    sources: [],
    colors: { a: "teal", b: "orange" },
    ownTasks: [],
    ownEvents: [],
    ownVehicles: [],
    receipts: [],
    ...given,
  })
const show = (...args: Parameters<typeof build>) =>
  build(...args).map(({ group, title, when }) =>
    `${group}: ${title}, ${when}`.replace(/, $/, "")
  )
const circle = (id: string, role: CircleRole = "owner") => ({
  id,
  name: `Keluarga ${id}`,
  role,
})

test("only the reader's own open tasks, from late until tomorrow", () => {
  const tasks = [
    task("later", { dueOn: "2026-12-27" }),
    task("tomorrow", { dueOn: "2026-12-26", dueAt: "08:00" }),
    task("tuition", { dueAt: "17:00" }),
    task("today"),
    task("yesterday", { dueOn: "2026-12-24", status: "late" }),
    task("bill", { dueOn: "2026-12-23", status: "late" }),
    task("someday", { dueOn: null }),
    task("done", { status: "done" }),
    task("theirs", { assigneeId: "along" }),
    task("free", { assigneeId: null, status: "unassigned" }),
  ]
  const given = {
    sources: [{ circle: circle("a"), tasks, events: [] }],
    ownTasks: [task("own", { dueAt: "09:00" })],
  }
  assert.deepEqual(show(given), [
    "late: bill, 2 hari lewat",
    "late: yesterday, Semalam",
    "today: today",
    "today: own, 9 pagi",
    "today: tuition, 5 petang",
    "soon: tomorrow, Esok, 8 pagi",
  ])
  const all = build(given)
  assert.equal(urgentCount(all), 5)
  assert.deepEqual(
    all.slice(2, 4).map(({ place, color, href }) => [place, color, href]),
    [
      ["Keluarga a", "teal", "/home?tab=tasks&open=today"],
      ["Saya sahaja", undefined, "/home?tab=tasks&open=own"],
    ]
  )
})

test("an event stays until it ends, also past midnight and for days", () => {
  const events = [
    event("over", { startsAt: "09:00", endsAt: "10:00" }),
    event("lunch", { startsAt: "13:00" }),
    event("dinner", { startsAt: "20:00", endsAt: "22:00" }),
    event("fair"),
    event("trip", { day: "2026-12-20", endsOn: "2026-12-28" }),
    event("last day", { day: "2026-12-20", endsOn: "2026-12-25" }),
    event("wedding", { day: "2026-12-26", startsAt: "11:00" }),
    event("next week", { day: "2027-01-01" }),
    event("yesterday", { day: "2026-12-24" }),
    event("birthday", { day: "2025-12-26", repeat: "yearly" }),
  ]
  assert.deepEqual(show({ ownEvents: events }), [
    "today: fair, Sepanjang hari",
    "today: trip, Hingga 28 Dis",
    "today: last day, Hari terakhir",
    "today: lunch, 1 tengah hari",
    "today: dinner, 8 malam",
    "soon: birthday, Esok",
    "soon: wedding, Esok, 11 pagi",
  ])

  const night = event("night", {
    startsAt: "20:00",
    endsOn: "2026-12-26",
    endsAt: "01:00",
  })
  // Half past midnight, then a quarter past one.
  const late = new Date("2026-12-25T16:30:00Z")
  assert.deepEqual(show({ ownEvents: [night] }, late), [
    "today: night, Hingga 1 pagi",
  ])
  // The calendar has it on the day it began.
  assert.match(build({ ownEvents: [night] }, late)[0].href, /date=2026-12-25&/)
  assert.deepEqual(
    show({ ownEvents: [night] }, new Date("2026-12-25T17:15:00Z")),
    []
  )
})

test("the same event in two circles is one reminder", () => {
  const sources = ["a", "b"].map((id) => ({
    circle: circle(id, "viewer"),
    tasks: [],
    events: [event(`kenduri-${id}`, { title: "Kenduri" })],
  }))
  assert.deepEqual(
    build({ sources }).map(({ place, color }) => [place, color]),
    [["Keluarga a, Keluarga b", "teal"]]
  )
})

test("papers a month ahead, a service two weeks, and until renewed", () => {
  const dates = (day: string) =>
    show({
      ownVehicles: [
        vehicle({ roadTaxOn: day, insuranceOn: day, nextServiceOn: day }),
      ],
    })
  assert.deepEqual(dates("2027-01-25"), [])
  assert.deepEqual(dates("2027-01-24"), [
    "soon: Cukai jalan Myvi tamat, 24 Jan",
    "soon: Insurans Myvi tamat, 24 Jan",
  ])
  assert.equal(dates("2027-01-09").length, 2)
  assert.equal(dates("2027-01-08").length, 3)
  // The last valid day is not late yet.
  assert.equal(dates("2026-12-25")[0], "today: Cukai jalan Myvi tamat")
  assert.equal(dates("2026-11-25")[2], "late: Servis Myvi, 30 hari lewat")
})

test("a bill a week ahead, also to everyone who could take it", () => {
  const free = { isBill: true, assigneeId: null, status: "unassigned" as const }
  const tasks = [
    task("mine", { isBill: true, dueOn: "2027-01-01", amountSen: 18_000 }),
    task("later", { isBill: true, dueOn: "2027-01-02" }),
    task("free", { ...free, dueOn: "2026-12-30" }),
    task("theirs", { isBill: true, assigneeId: "along" }),
  ]
  const given = (role: CircleRole) => ({
    sources: [{ circle: circle("a", role), tasks, events: [] }],
  })
  assert.deepEqual(show(given("caregiver")), [
    "soon: free, 30 Dis",
    "soon: mine, 1 Jan",
  ])
  const [first, second] = build(given("caregiver"))
  assert.equal(first.place, "Keluarga a, belum ada orang")
  assert.equal(first.href, "/home?tab=free&open=free")
  assert.equal(second.amount, "RM 180.00")
  // A viewer cannot pay it.
  assert.deepEqual(show(given("viewer")), ["soon: mine, 1 Jan"])
})

test("an e-invoice still to ask for is reminded of until the month ends", () => {
  assert.equal(monthToAsk("2026-12-23"), undefined)
  assert.equal(monthToAsk("2026-12-24"), "2026-12")
  const receipt = (id: string, eInvoiceStep: string, createdBy = "me") =>
    ({
      id,
      title: id,
      paidOn: "2026-12-03",
      createdBy,
      details: { eInvoiceStep },
    }) as unknown as Task
  const circle = (role: CircleRole) => ({ id: "a", name: "Keluarga", role })
  const receipts = [
    { receipt: receipt("own", "wanted") },
    { receipt: { ...receipt("shop", "wanted"), businessId: "b" } },
    { receipt: receipt("asked", "asked") },
    { receipt: receipt("shared", "wanted"), circle: circle("caregiver") },
    { receipt: receipt("theirs", "wanted", "x"), circle: circle("owner") },
    { receipt: receipt("only-looks", "wanted"), circle: circle("viewer") },
  ]
  const found = build({ receipts })
  assert.deepEqual(
    found.map(({ title, when, href }) => [title, when, href]),
    [
      ["Minta e-Invois: own", "31 Dis", "/spending?month=2026-12&open=own"],
      [
        "Minta e-Invois: shop",
        "31 Dis",
        "/businesses/b?month=2026-12&open=shop",
      ],
      [
        "Minta e-Invois: shared",
        "31 Dis",
        "/circles/a/payments?month=2026-12&open=shared",
      ],
    ]
  )
  const lastDay = new Date("2026-12-31T07:00:00Z")
  assert.equal(urgentCount(build({ receipts }, lastDay)), 3)
})

test("the bell is read again when the day ends in Malaysia", () => {
  const hour = 60 * 60_000
  assert.equal(msToTomorrow(new Date("2026-12-25T15:00:00Z")), hour)
  assert.equal(msToTomorrow(new Date("2026-12-25T16:00:00Z")), 24 * hour)
})
