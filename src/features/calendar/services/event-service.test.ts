import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  calendarEvents,
  circleMembers,
  circles,
  rateLimits,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import { D1EventRepository } from "../repositories/d1-event-repository.ts"
import { D1PersonalEventRepository } from "../repositories/d1-personal-event-repository.ts"
import type { FamilyEventInput } from "../types/calendar.ts"
import { EventService } from "./event-service.ts"

let db: Database
let dispose: () => Promise<void>
let circleRepository: D1CircleRepository
let service: EventService
let owner: AuthUser
let caregiver: AuthUser
let helper: AuthUser
let viewer: AuthUser
let outsider: AuthUser
let circleId: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const CHANGED = code("circle.changed")
const FORBIDDEN = code("circle.forbidden")

const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const KENDURI: FamilyEventInput = {
  title: "Kenduri",
  day: "2026-12-24",
  startsAt: "20:00",
  endsOn: null,
  endsAt: null,
  place: "Dewan",
  label: null,
  notes: null,
  repeat: null,
}
const list = (user = owner, month = "2026-12") =>
  service.list(user, circleId, `${month}-01`, `${month}-31`)
const add = async (user: AuthUser, change: object = {}) => {
  await service.add(user, [circleId], { ...KENDURI, ...change })
  return (await list())[0].id
}
const at = (eventId: string, circle: string | null = circleId) => [
  { circleId: circle, eventId },
]
const history = async () =>
  (await circleRepository.listEvents(circleId))
    .filter(({ action }) => action.startsWith("event_"))
    .map(({ action, subject }) => `${action}: ${subject}`)
    .sort()
const attempts = (user: AuthUser, circle: string, id: string) => [
  () => service.add(user, [circle], KENDURI),
  () => service.edit(user, at(id, circle), { ...KENDURI, title: "Dicuri" }),
  () => service.remove(user, at(id, circle)),
]

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([db.delete(users), db.delete(rateLimits)])
  circleRepository = new D1CircleRepository(db)
  service = new EventService({
    repository: new D1EventRepository(db),
    personal: new D1PersonalEventRepository(db),
    circles: circleRepository,
    limiter: new RateLimiter(db),
  })
  owner = await addUser("pemilik")
  caregiver = await addUser("penjaga")
  helper = await addUser("pembantu")
  viewer = await addUser("pemerhati")
  outsider = { ...(await addUser("orang-luar")), isSuperAdmin: true }
  circleId = (await circleRepository.create("Keluarga", owner.id, 9))!
  await db.insert(circleMembers).values([
    { circleId, userId: caregiver.id, role: "caregiver" },
    { circleId, userId: helper.id, role: "caregiver" },
    { circleId, userId: viewer.id, role: "viewer" },
  ])
})

test("add, edit and remove; each step is recorded", async () => {
  await service.add(caregiver, [circleId], {
    ...KENDURI,
    startsAt: "",
    place: " ",
    label: null,
    notes: null,
  })
  const [event] = await list(viewer)
  assert.deepEqual(event, {
    id: event.id,
    title: "Kenduri",
    day: "2026-12-24",
    startsAt: null,
    endsOn: null,
    endsAt: null,
    place: null,
    label: null,
    notes: null,
    repeat: null,
    createdBy: caregiver.id,
  })
  // Any member who does tasks may correct it.
  await service.edit(helper, at(event.id), KENDURI)
  // Nothing changed, nothing recorded.
  await service.edit(helper, at(event.id), KENDURI)
  await service.remove(caregiver, at(event.id))
  assert.deepEqual(await list(), [])
  assert.deepEqual(await history(), [
    "event_added: Kenduri, 24 Dis 2026",
    "event_removed: Kenduri, 24 Dis 2026, 8 malam, di Dewan",
    "event_updated: Kenduri, 24 Dis 2026, kepada Kenduri, 24 Dis 2026, 8 malam, di Dewan",
  ])
})

test("a month holds its own days only, in order", async () => {
  for (const [day, startsAt] of [
    ["2026-12-31", "09:00"],
    ["2026-12-31", null],
    ["2026-12-01", "23:59"],
    ["2026-11-30", null],
    ["2027-01-01", null],
  ]) {
    await service.add(owner, [circleId], { ...KENDURI, day, startsAt })
  }
  assert.deepEqual(
    (await list()).map(({ day, startsAt }) => [day, startsAt]),
    [
      ["2026-12-01", "23:59"],
      ["2026-12-31", null],
      ["2026-12-31", "09:00"],
    ]
  )
  assert.equal((await list(owner, "2027-01")).length, 1)
})

test("an event over several days is found on each, and has its end", async () => {
  await service.add(owner, [circleId], {
    ...KENDURI,
    title: "Balik kampung",
    day: "2026-11-29",
    endsOn: "2027-01-02",
    endsAt: "14:00",
  })
  for (const month of ["2026-11", "2026-12", "2027-01"]) {
    assert.equal((await list(owner, month)).length, 1)
  }
  assert.equal((await list(owner, "2027-02")).length, 0)
  const [{ id }] = await list()
  // The same day is no other day.
  await service.edit(owner, at(id), {
    ...KENDURI,
    endsOn: KENDURI.day,
    endsAt: "22:30",
  })
  const [event] = await list()
  assert.deepEqual([event.endsOn, event.endsAt], [null, "22:30"])
  assert.deepEqual(await history(), [
    "event_added: Balik kampung, 29 Nov 2026, 8 malam hingga 2 Jan 2027, 2 petang, di Dewan",
    "event_updated: Balik kampung, 29 Nov 2026, 8 malam hingga 2 Jan 2027, 2 petang, di Dewan, kepada Kenduri, 24 Dis 2026, 8 malam hingga 10:30 malam, di Dewan",
  ])
})

test("viewers and outsiders change nothing", async () => {
  const id = await add(owner)
  for (const attempt of attempts(viewer, circleId, id)) {
    await assert.rejects(attempt, FORBIDDEN)
  }
  for (const attempt of attempts(outsider, circleId, id)) {
    await assert.rejects(attempt, code("circle.not_found"))
  }
  assert.deepEqual(await list(outsider), [])
  // Nor through a circle of their own.
  const own = (await circleRepository.create("Lain", outsider.id, 9))!
  for (const attempt of attempts(outsider, own, id).slice(1)) {
    await assert.rejects(attempt, CHANGED)
  }
  assert.equal((await list())[0].title, "Kenduri")
  assert.equal((await history()).length, 1)
})

test("ordinary members remove only what they added", async () => {
  const id = await add(caregiver)
  await assert.rejects(service.remove(helper, at(id)), FORBIDDEN)
  await service.remove(owner, at(id))
  assert.deepEqual(await list(), [])
})

test("an event only for oneself is seen and changed by nobody else", async () => {
  await service.add(owner, [], KENDURI)
  const own = (user: AuthUser) =>
    service.listOwn(user, "2026-12-01", "2026-12-31")
  const [{ id }] = await own(owner)
  assert.deepEqual([await list(), await own(outsider)], [[], []])
  const changes = { ...KENDURI, title: "Temu janji" }
  await assert.rejects(service.edit(outsider, at(id, null), changes), CHANGED)
  await assert.rejects(service.remove(outsider, at(id, null)), CHANGED)
  // Nor through a circle.
  await assert.rejects(service.remove(owner, at(id)), CHANGED)
  await service.edit(owner, at(id, null), changes)
  assert.equal((await own(owner))[0].title, "Temu janji")
  await service.remove(owner, at(id, null))
  assert.deepEqual(await own(owner), [])
  assert.deepEqual(await history(), [])
})

test("several circles at once: all of them, or none", async () => {
  const second = (await circleRepository.create("Mertua", owner.id, 9))!
  const seen = (circle: string) =>
    service.list(owner, circle, "2026-12-01", "2026-12-31")
  await service.add(owner, [circleId, second, second], KENDURI)
  const [[a], [b]] = [await seen(circleId), await seen(second)]
  const both = [...at(a.id), ...at(b.id, second)]
  await service.edit(owner, both, { ...KENDURI, title: "Akikah" })
  assert.equal((await seen(second))[0].title, "Akikah")
  assert.equal((await seen(circleId))[0].title, "Akikah")

  // One circle that is not theirs stops the rest.
  for (const attempt of [
    () => service.add(caregiver, [circleId, second], KENDURI),
    () => service.edit(caregiver, both, KENDURI),
    () => service.remove(caregiver, both),
  ]) {
    await assert.rejects(attempt, code("circle.not_found"))
  }
  assert.equal((await seen(circleId)).length, 1)
  await service.remove(owner, both)
  assert.deepEqual([await seen(circleId), await seen(second)], [[], []])
  for (const wrong of [null, "x", Array(51).fill(circleId)]) {
    await assert.rejects(service.add(owner, wrong, KENDURI), CHANGED)
  }
  await assert.rejects(service.remove(owner, []), CHANGED)
})

test("a role lost after the check stops the change", async () => {
  const id = await add(owner)
  const repository = new D1EventRepository(db)
  const stale = {
    circleId,
    userId: caregiver.id,
    role: "caregiver" as const,
    displayName: "penjaga",
  }
  const [event] = await list()
  assert.equal(event.id, id)
  const change = { actor: stale, event, subject: "x" }
  await db
    .update(circleMembers)
    .set({ role: "viewer" })
    .where(eq(circleMembers.userId, caregiver.id))
  assert.equal(await repository.add([stale], KENDURI, "x"), false)
  assert.equal(await repository.update([change], KENDURI), false)
  assert.equal(await repository.remove([change]), false)
  assert.equal((await list()).length, 1)
  assert.equal((await history()).length, 1)
})

test("a role lost in one circle leaves the others as they were too", async () => {
  const second = (await circleRepository.create("Mertua", owner.id, 9))!
  await service.add(owner, [circleId, second], KENDURI)
  const seen = async (circle: string) =>
    (await service.list(owner, circle, "2026-12-01", "2026-12-31")).map(
      ({ title }) => title
    )
  const [mine] = await list()
  const [other] = await service.list(owner, second, "2026-12-01", "2026-12-31")
  const good = {
    circleId,
    userId: owner.id,
    role: "owner" as const,
    displayName: "pemilik",
  }
  const lost = { ...good, circleId: second, role: "admin" as const }
  const changes = [
    { actor: good, event: mine, subject: "x" },
    { actor: lost, event: other, subject: "x" },
  ]
  const repository = new D1EventRepository(db)
  const before = await history()
  const renamed = { ...KENDURI, title: "Akikah" }
  for (const order of [changes, changes.toReversed()]) {
    const actors = order.map(({ actor }) => actor)
    assert.equal(await repository.add(actors, KENDURI, "x"), false)
    assert.equal(await repository.update(order, renamed), false)
    assert.equal(await repository.remove(order), false)
  }
  // Nor when one of the events is gone, or belongs to another circle.
  const swapped = [changes[0], { ...changes[0], event: other }]
  assert.equal(await repository.remove(swapped), false)
  assert.deepEqual(await seen(circleId), ["Kenduri"])
  assert.deepEqual(await seen(second), ["Kenduri"])
  assert.deepEqual(await history(), before)
})

test("one event named many times is changed once, and never beside a private one", async () => {
  const id = await add(owner)
  const many = Array(20).fill(at(id)[0])
  await service.edit(owner, many, { ...KENDURI, title: "Akikah" })
  assert.equal((await history()).length, 2)
  await assert.rejects(
    service.edit(owner, [...at(id), ...at("x", null)], KENDURI),
    CHANGED
  )
  assert.equal((await list())[0].title, "Akikah")
  await assert.rejects(
    service.edit(owner, at(id), { ...KENDURI, endsOn: 20261225 }),
    code("event.invalid")
  )
  await service.remove(owner, many)
  assert.deepEqual(await list(), [])
})

test("events outlive whoever added them, not a deleted circle", async () => {
  const id = await add(caregiver)
  await db.delete(circleMembers).where(eq(circleMembers.userId, caregiver.id))
  await db.delete(users).where(eq(users.id, caregiver.id))
  assert.equal((await list())[0].createdBy, null)
  await db.update(circles).set({ deletedAt: new Date() })
  assert.deepEqual(await list(), [])
  await assert.rejects(service.remove(owner, at(id)), code("circle.not_found"))
})

test("only sound events are kept", async () => {
  for (const change of [
    { title: "\u200b" },
    { title: "x".repeat(201) },
    { day: "2026-02-30" },
    { day: "1999-12-31" },
    { day: null },
    { startsAt: "24:00" },
    { startsAt: "8 malam" },
    { endsOn: "2026-12-23" },
    { endsOn: "2026-02-30" },
    { endsAt: "24:00", endsOn: "2026-12-25" },
    { endsAt: "20:00" },
    { endsAt: "21:00", startsAt: null },
    { place: "x".repeat(201) },
    { repeat: "daily" },
    { repeat: "yearly", endsOn: "2027-12-23" },
  ]) {
    await assert.rejects(
      service.add(owner, [circleId], { ...KENDURI, ...change }),
      (error: { code?: string }) => Boolean(error.code?.startsWith("event."))
    )
  }
  await assert.rejects(service.add(owner, [circleId], null))
  // The database refuses them too.
  for (const change of [
    { title: " " },
    { day: "2026-02-30" },
    { startsAt: "24:00" },
    { endsOn: "2026-12-24" },
    { endsOn: "2026-12-99" },
    { endsAt: "19:00" },
    { endsAt: "21:00", startsAt: null },
    { place: "" },
    { repeat: "daily" as "yearly" },
    { repeat: "yearly" as const, endsOn: "2027-12-23" },
  ]) {
    await assert.rejects(async () =>
      db.insert(calendarEvents).values({ circleId, ...KENDURI, ...change })
    )
  }
})

test("labels and notes: cleaned, limited, and never copied to the history", async () => {
  const id = await add(helper, {
    label: "gathering",
    notes: "  Bawa kuih \r\n\r\n\r\n\u202eParkir belakang ",
  })
  const [event] = await list()
  assert.equal(event.label, "gathering")
  assert.equal(event.notes, "Bawa kuih\n\nParkir belakang")

  await service.edit(helper, at(id), { ...KENDURI, notes: "Rahsia baharu" })
  assert.deepEqual(
    [(await list())[0].label, (await list())[0].notes],
    [null, "Rahsia baharu"]
  )
  const history = await circleRepository.listEvents(circleId)
  assert.equal(
    history.filter(({ action }) => action === "event_updated").length,
    1
  )
  assert.ok(!JSON.stringify(history).includes("Rahsia"))

  await assert.rejects(add(helper, { label: "x" }), code("event.label.invalid"))
  await assert.rejects(
    add(helper, { notes: "a".repeat(1001) }),
    code("event.notes.invalid")
  )
})

test("a yearly event is found in every later year, not before", async () => {
  const yearly = { ...KENDURI, title: "Hari jadi Mak", repeat: "yearly" }
  await service.add(owner, [circleId], yearly)
  await service.add(owner, [], yearly)
  const own = (month: string) =>
    service.listOwn(owner, `${month}-01`, `${month}-31`)
  assert.equal((await list(owner, "2026-11")).length, 0)
  assert.equal((await own("2026-11")).length, 0)
  assert.equal((await list(owner, "2031-12"))[0].repeat, "yearly")
  assert.equal((await own("2031-12"))[0].repeat, "yearly")
  const [{ id }] = await list()
  await service.edit(owner, at(id), { ...yearly, repeat: null })
  assert.equal((await list(owner, "2031-12")).length, 0)
  assert.deepEqual(await history(), [
    "event_added: Hari jadi Mak, 24 Dis 2026, 8 malam, di Dewan, setiap tahun",
    "event_updated: Hari jadi Mak, 24 Dis 2026, 8 malam, di Dewan, setiap tahun, kepada Hari jadi Mak, 24 Dis 2026, 8 malam, di Dewan",
  ])
})

test("sent again after a lost signal, it is still one event", async () => {
  const second = (await circleRepository.create("Mertua", owner.id, 9))!
  const [shared, own] = [crypto.randomUUID(), crypto.randomUUID()]
  for (let time = 0; time < 2; time++) {
    await service.add(owner, [circleId, second], KENDURI, shared)
    await service.add(owner, [], KENDURI, own)
  }
  assert.equal((await list()).length, 1)
  const dates = ["2026-12-01", "2026-12-31"] as const
  assert.equal((await service.list(owner, second, ...dates)).length, 1)
  assert.equal((await service.listOwn(owner, ...dates)).length, 1)
  assert.equal((await history()).length, 1)
})

test("an old form does not undo what someone else changed", async () => {
  const id = await add(owner)
  await service.edit(helper, at(id), { ...KENDURI, startsAt: "21:00" }, KENDURI)
  await assert.rejects(
    service.edit(owner, at(id), { ...KENDURI, notes: "Bawa kuih" }, KENDURI),
    CHANGED
  )
  const [{ startsAt, notes }] = await list()
  assert.deepEqual([startsAt, notes], ["21:00", null])
})

test("one's own event is not undone by an old form either", async () => {
  await service.add(owner, [], KENDURI)
  const own = () => service.listOwn(owner, "2026-12-01", "2026-12-31")
  const [before] = await own()
  const later = { ...KENDURI, startsAt: "21:00" }
  await service.edit(owner, at(before.id, null), later, KENDURI)
  await assert.rejects(
    service.edit(
      owner,
      at(before.id, null),
      { ...KENDURI, notes: "Bawa kuih" },
      KENDURI
    ),
    CHANGED
  )
  // Changed between the check and the change: the database refuses.
  const personal = new D1PersonalEventRepository(db)
  assert.equal(await personal.update(owner.id, before, KENDURI), false)
  assert.equal((await own())[0].startsAt, "21:00")
})

test("changed between the check and the change, nothing is written", async () => {
  await add(owner)
  const [event] = await list()
  await service.edit(helper, at(event.id), { ...KENDURI, notes: "Baharu" })
  const actor = {
    circleId,
    userId: owner.id,
    role: "owner" as const,
    displayName: "pemilik",
  }
  const repository = new D1EventRepository(db)
  const change = [{ actor, event, subject: "x" }]
  assert.equal(await repository.update(change, KENDURI), false)
  assert.equal(await repository.remove(change), false)
  assert.equal((await list())[0].notes, "Baharu")
  // Nor is there anything to do for no event at all.
  assert.equal(await repository.update([], KENDURI), false)
  assert.equal(await repository.add([], KENDURI, "x"), false)
})

test("an id someone else has is refused, and not called saved", async () => {
  const id = crypto.randomUUID()
  await service.add(owner, [circleId], KENDURI, id)
  const second = (await circleRepository.create("Lain", outsider.id, 9))!
  await assert.rejects(service.add(outsider, [second], KENDURI, id))
  await service.add(owner, [], KENDURI, id)
  await assert.rejects(service.add(outsider, [], KENDURI, id))
  assert.equal((await list()).length, 1)
})
