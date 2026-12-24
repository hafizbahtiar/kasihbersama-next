import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { and, eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circleEvents,
  circleMembers,
  circles,
  listItems,
  lists,
  personalListItems,
  rateLimits,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1CircleRepository } from "../../circles/repositories/d1-circle-repository.ts"
import { D1CircleListRepository } from "../repositories/d1-circle-list-repository.ts"
import { D1PersonalListRepository } from "../repositories/d1-personal-list-repository.ts"
import { ListService, MAX_ITEMS, MAX_LISTS } from "./list-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: ListService
let owner: AuthUser
let helper: AuthUser
let other: AuthUser
let viewer: AuthUser
let outsider: AuthUser
let circleId: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const FOOD = { type: "shopping", title: "Barang dapur" }
const only = async (user = owner, place: string | null = circleId) =>
  (await service.list(user, place))[0]
const addItem = (
  user: AuthUser,
  place: string | null,
  listId: string,
  item: object | undefined
) =>
  service.addItems(user, place, listId, [{ id: crypto.randomUUID(), ...item }])
/** Every change someone could try on a list and its first item. */
const attempts = (
  user: AuthUser,
  place: string | null,
  listId: string,
  itemId: string
) => [
  () => service.rename(user, place, listId, { title: "Dicuri" }),
  () => service.remove(user, place, listId),
  () => addItem(user, place, listId, { name: "Dicuri" }),
  () => service.editItem(user, place, itemId, { name: "Dicuri" }),
  () => service.setItemDone(user, place, itemId, true),
  () => service.removeItem(user, place, itemId),
]
const refusedAll = async (
  tries: (() => Promise<unknown>)[],
  expected: string
) => {
  for (const attempt of tries) {
    await assert.rejects(attempt(), code(expected))
  }
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([db.delete(users), db.delete(rateLimits)])
  const circleRepository = new D1CircleRepository(db)
  service = new ListService({
    circles: circleRepository,
    ofCircle: (actor) => new D1CircleListRepository(db, actor),
    ofPerson: (ownerId) => new D1PersonalListRepository(db, ownerId),
    limiter: new RateLimiter(db),
  })
  owner = await addUser("pemilik")
  helper = await addUser("pembantu")
  other = await addUser("lain")
  viewer = await addUser("pemerhati")
  outsider = { ...(await addUser("orang-luar")), isSuperAdmin: true }
  circleId = (await circleRepository.create("Keluarga", owner.id, 9))!
  await db.insert(circleMembers).values([
    { circleId, userId: helper.id, role: "caregiver" },
    { circleId, userId: other.id, role: "caregiver" },
    { circleId, userId: viewer.id, role: "viewer" },
  ])
})

test("a shopping trip, in a circle and in private", async () => {
  for (const place of [circleId, null]) {
    const id = await service.create(owner, place, FOOD)
    for (const item of [
      { name: " Beras\u202e ", quantity: 1.5, unit: "kg", priceSen: 390 },
      { name: "Telur" },
      { name: "Susu", quantity: 2, unit: "tin" },
    ]) {
      await addItem(owner, place, id, item)
    }
    const { items } = await only(owner, place)
    assert.deepEqual(
      items.map(({ name, quantity, unit, priceSen }) => [
        name,
        quantity,
        unit,
        priceSen,
      ]),
      [
        ["Beras", 1.5, "kg", 390],
        ["Telur", 1, null, null],
        ["Susu", 2, "tin", null],
      ]
    )
    await service.setItemDone(owner, place, items[0].id, true)
    await service.setItemDone(owner, place, items[1].id, true)
    await service.setItemDone(owner, place, items[1].id, false)
    await service.editItem(owner, place, items[1].id, {
      name: "Telur ayam",
      quantity: 2,
      unit: "papan",
      priceSen: 1450,
    })
    const seen = await only(owner, place)
    assert.deepEqual(
      [seen.items[1].quantity, seen.items[1].unit, seen.items[1].priceSen],
      [2, "papan", 1450]
    )
    assert.deepEqual(
      seen.items.map(({ doneAt }) => doneAt !== null),
      [true, false, false]
    )
    assert.equal(seen.items[0].doneBy?.name, place ? "pemilik" : undefined)

    await service.resetItems(owner, place, id)
    assert.ok((await only(owner, place)).items.every((item) => !item.doneAt))
    await service.setItemDone(owner, place, items[2].id, true)
    await service.removeDoneItems(owner, place, id)
    await service.removeItem(owner, place, items[0].id)
    assert.deepEqual(
      (await only(owner, place)).items.map(({ name }) => name),
      ["Telur ayam"]
    )
    await service.rename(owner, place, id, { title: "Pasar" })
    assert.equal((await only(owner, place)).title, "Pasar")
    await service.remove(owner, place, id)
    assert.deepEqual(await service.list(owner, place), [])
  }
  // Nothing is left behind, and only the lists are in the history.
  assert.equal((await db.select().from(listItems)).length, 0)
  assert.equal((await db.select().from(personalListItems)).length, 0)
  assert.deepEqual(
    (await db.select().from(circleEvents))
      .filter(({ action }) => action.startsWith("list_"))
      .map(({ action, subject }) => `${action}: ${subject}`)
      .sort(),
    [
      "list_added: Barang dapur",
      "list_removed: Pasar",
      "list_renamed: Barang dapur kepada Pasar",
    ]
  )
})

test("two people ticking the same item: the first one keeps it", async () => {
  const id = await service.create(owner, circleId, FOOD)
  await addItem(owner, circleId, id, { name: "Beras" })
  const [{ id: itemId }] = (await only()).items
  await service.setItemDone(helper, circleId, itemId, true)
  await service.setItemDone(other, circleId, itemId, true)
  assert.equal((await only(viewer)).items[0].doneBy?.name, "pembantu")
})

test("outsiders, viewers and other circles change nothing", async () => {
  const id = await service.create(owner, circleId, FOOD)
  await addItem(owner, circleId, id, { name: "Beras" })
  const before = await only()
  const itemId = before.items[0].id

  assert.deepEqual(await service.list(outsider, circleId), [])
  await refusedAll(attempts(outsider, circleId, id, itemId), "circle.not_found")
  await refusedAll(attempts(viewer, circleId, id, itemId), "circle.forbidden")

  // Through a circle of their own, or as if it were private.
  const [mine] = await db.insert(circles).values({ name: "Lain" }).returning()
  await db
    .insert(circleMembers)
    .values({ circleId: mine.id, userId: outsider.id, role: "owner" })
  for (const place of [mine.id, null]) {
    await refusedAll(attempts(outsider, place, id, itemId), "list.changed")
    await service.removeDoneItems(outsider, place, id)
    await service.resetItems(outsider, place, id)
  }
  assert.deepEqual(await only(), before)

  // And a private one, by someone in a circle with its owner.
  const own = await service.create(owner, null, FOOD)
  await addItem(owner, null, own, { name: "Hadiah" })
  const secret = await only(owner, null)
  for (const place of [circleId, null]) {
    await refusedAll(
      attempts(helper, place, own, secret.items[0].id),
      "list.changed"
    )
  }
  assert.deepEqual(await service.list(helper, null), [])
  assert.deepEqual(await only(owner, null), secret)
})

test("only its creator or a manager deletes a list", async () => {
  const id = await service.create(helper, circleId, FOOD)
  await assert.rejects(
    service.remove(other, circleId, id),
    code("circle.forbidden")
  )
  await service.remove(helper, circleId, id)
  await service.remove(
    owner,
    circleId,
    await service.create(helper, circleId, FOOD)
  )
  assert.deepEqual(await service.list(owner, circleId), [])
})

test("someone who just lost their role cannot finish a change", async () => {
  const id = await service.create(owner, circleId, FOOD)
  await addItem(owner, circleId, id, { name: "Beras" })
  const before = await only()
  const stale = new D1CircleListRepository(db, {
    circleId,
    userId: helper.id,
    role: "caregiver",
    displayName: "pembantu",
  })
  await db
    .update(circleMembers)
    .set({ role: "viewer" })
    .where(
      and(
        eq(circleMembers.circleId, circleId),
        eq(circleMembers.userId, helper.id)
      )
    )
  const item = { name: "x", quantity: 1, unit: null, priceSen: null }
  const itemId = before.items[0].id
  assert.deepEqual(
    await Promise.all([
      stale.create("x", { type: "shopping", title: "x" }, 20),
      stale.rename(before, "x"),
      stale.remove(before),
      stale.addItems(id, [{ id: crypto.randomUUID(), ...item }], 100),
      stale.editItem(itemId, item),
      stale.setItemDone(itemId, true),
      stale.removeItem(itemId),
    ]),
    Array(7).fill(false)
  )
  assert.deepEqual(await only(), before)
})

test("limits hold for requests at the same moment", async () => {
  for (const place of [circleId, null]) {
    const made = await Promise.allSettled(
      Array.from({ length: MAX_LISTS + 3 }, () =>
        service.create(owner, place, FOOD)
      )
    )
    assert.equal((await service.list(owner, place)).length, MAX_LISTS)
    for (const result of made) {
      assert.ok(
        result.status === "fulfilled" || code("list.limit")(result.reason)
      )
    }
  }
  const { id } = await only()
  await db.insert(listItems).values(
    Array.from({ length: MAX_ITEMS - 1 }, (_, at) => ({
      circleId,
      listId: id,
      name: `${at}`,
    })).slice(0, 10)
  )
  for (let left = MAX_ITEMS - 11; left > 0; left -= 10) {
    await db.insert(listItems).values(
      Array.from({ length: Math.min(left, 10) }, (_, at) => ({
        circleId,
        listId: id,
        name: `${left}-${at}`,
      }))
    )
  }
  const added = await Promise.allSettled(
    ["a", "b", "c"].map((name) => addItem(owner, circleId, id, { name }))
  )
  assert.equal(added.filter(({ status }) => status === "fulfilled").length, 1)
  assert.equal((await only()).items.length, MAX_ITEMS)
})

test("nonsense is refused, and the database keeps circles apart", async () => {
  const id = await service.create(owner, circleId, FOOD)
  for (const [raw, expected] of [
    [null, "list.type.invalid"],
    [{ type: "x", title: "x" }, "list.type.invalid"],
    [{ type: "shopping", title: " \u200b " }, "list.title.invalid"],
    [{ type: "shopping", title: "x".repeat(101) }, "list.title.invalid"],
  ] as const) {
    await assert.rejects(service.create(owner, circleId, raw), code(expected))
  }
  for (const [raw, expected] of [
    [undefined, "list.item.invalid"],
    [{ name: {} }, "list.item.invalid"],
    [{ name: "x".repeat(201) }, "list.item.invalid"],
    [{ name: "x", quantity: 0 }, "list.quantity.invalid"],
    [{ name: "x", quantity: NaN }, "list.quantity.invalid"],
    [{ name: "x", quantity: "2" }, "list.quantity.invalid"],
    [{ name: "x", quantity: 10_000 }, "list.quantity.invalid"],
    [{ name: "x", unit: "gantang" }, "list.unit.invalid"],
    [{ name: "x", priceSen: -1 }, "list.price.invalid"],
    [{ name: "x", priceSen: 1.5 }, "list.price.invalid"],
    [{ name: "x", priceSen: 10_000_000 }, "list.price.invalid"],
  ] as const) {
    await assert.rejects(addItem(owner, circleId, id, raw), code(expected))
  }
  const [far] = await db.insert(circles).values({ name: "Lain" }).returning()
  await assert.rejects(
    db.insert(listItems).values({ circleId: far.id, listId: id, name: "x" })
  )
  assert.equal((await db.select().from(lists)).length, 1)
})

test("several at once: all or none, and never twice", async () => {
  const id = await service.create(owner, circleId, FOOD)
  const three = ["Kicap", "Garam", "Lada"].map((name) => ({
    id: crypto.randomUUID(),
    name,
  }))
  const names = async () => (await only()).items.map(({ name }) => name)
  await service.addItems(owner, circleId, id, three)
  // As after a lost connection.
  await service.addItems(owner, circleId, id, three)
  assert.deepEqual(await names(), ["Kicap", "Garam", "Lada"])

  const many = (count: number) =>
    Array.from({ length: count }, (_, at) => ({
      id: crypto.randomUUID(),
      name: `${at}`,
    }))
  await assert.rejects(
    service.addItems(owner, circleId, id, many(MAX_ITEMS - 2)),
    code("list.items.limit")
  )
  assert.equal((await names()).length, 3)
  await service.addItems(owner, circleId, id, many(MAX_ITEMS - 3))
  await service.addItems(owner, circleId, id, three)
  assert.equal((await names()).length, MAX_ITEMS)

  // An id that is already someone else's changes nothing of theirs.
  const own = await service.create(helper, null, FOOD)
  await service.addItems(helper, null, own, three)
  await assert.rejects(
    service.addItems(owner, null, await service.create(owner, null, FOOD), [
      { ...three[0], name: "Dicuri" },
    ]),
    code("list.changed")
  )
  assert.equal((await only(helper, null)).items[0].name, "Kicap")
  for (const raw of [[], {}, [{ id: "x", name: "x" }], many(MAX_ITEMS + 1)]) {
    await assert.rejects(service.addItems(owner, circleId, id, raw))
  }
})
