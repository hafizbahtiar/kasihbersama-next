import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circleEvents,
  circleInvitations,
  circleMembers,
  circles,
  fileErasures,
  persons,
  rateLimits,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import type { Mail } from "../../../infrastructure/mail/mailer.ts"
import { AppError } from "../../../shared/lib/app-error.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { planOf } from "../../plans/lib/plan.ts"
import { D1CircleRepository } from "../repositories/d1-circle-repository.ts"
import type { InvitableRole } from "../types/circle.ts"
import { CircleService } from "./circle-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: CircleService
let mails: Mail[]
let owner: AuthUser
let admin: AuthUser
let caregiver: AuthUser
let viewer: AuthUser
let outsider: AuthUser
let circleId: string

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const PROOF = { password: "betul", code: "" }
const UNPROVEN = code("auth.credentials.invalid")
const FORBIDDEN = code("circle.forbidden")
const NOT_FOUND = code("circle.not_found")
const OVER = code("circle.invitation.over")

const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
const receive = async (user: AuthUser) =>
  (await service.listReceivedInvitations(user))[0]
const join = async (user: AuthUser, role: InvitableRole) => {
  await service.invite(owner, circleId, user.email, role)
  await service.acceptInvitation(user, (await receive(user)).id)
}
const roles = async () =>
  Object.fromEntries(
    (await new D1CircleRepository(db).listMembers(circleId)).map((member) => [
      member.displayName,
      member.role,
    ])
  )
const history = async () =>
  (await db.select().from(circleEvents)).map((event) => event.action)

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([
    db.delete(users),
    db.delete(rateLimits),
    db.delete(fileErasures),
  ])
  mails = []
  service = new CircleService({
    repository: new D1CircleRepository(db),
    limiter: new RateLimiter(db),
    confirm: async (_user, proof) => {
      if (proof?.password !== PROOF.password) {
        throw new AppError("auth.credentials.invalid", "Kata laluan salah.")
      }
    },
    getMailer: () => ({ send: async (mail) => void mails.push(mail) }),
    appUrl: "https://app.test",
  })
  owner = await addUser("pemilik")
  admin = await addUser("pentadbir")
  caregiver = await addUser("penjaga")
  viewer = await addUser("pemerhati")
  outsider = await addUser("orang-luar")
  circleId = await service.create(owner, "  Keluarga   Mak ")
})

const fill = async () => {
  await join(admin, "admin")
  await join(caregiver, "caregiver")
  await join(viewer, "viewer")
}

test("create, invite, accept, and each step is recorded", async () => {
  assert.equal(
    await service.invite(owner, circleId, " Penjaga@Example.com ", "caregiver"),
    true
  )
  assert.equal(mails[0].to, caregiver.email)
  // Free text from a stranger stays out of our emails.
  assert.ok(!JSON.stringify(mails[0]).includes("Keluarga Mak"))

  const invitation = await receive(caregiver)
  assert.equal(invitation.circleName, "Keluarga Mak")
  assert.equal(invitation.invitedBy, owner.email)
  assert.equal(
    await service.acceptInvitation(caregiver, invitation.id),
    circleId
  )
  assert.deepEqual(await roles(), { pemilik: "owner", penjaga: "caregiver" })
  const [mine] = await service.listCircles(caregiver)
  assert.equal(mine.memberCount, 2)
  assert.deepEqual((await history()).sort(), ["created", "invited", "joined"])
  await assert.rejects(service.acceptInvitation(caregiver, invitation.id), OVER)
})

test("outsiders, super admins included, see and change nothing", async () => {
  await fill()
  const chief = { ...outsider, isSuperAdmin: true }
  for (const user of [outsider, chief]) {
    assert.equal(await service.getCircle(user, circleId), undefined)
    assert.deepEqual(await service.listCircles(user), [])
    assert.deepEqual(await service.listInvitations(user, circleId), [])
    assert.deepEqual(await service.listEvents(user, circleId), [])
    const results = await Promise.allSettled([
      service.rename(user, circleId, "Milik saya"),
      service.delete(user, circleId, "Keluarga Mak", PROOF),
      service.invite(user, circleId, user.email, "viewer"),
      service.changeRole(user, circleId, viewer.id, "admin"),
      service.removeMember(user, circleId, viewer.id),
      service.transferOwnership(user, circleId, user.id, PROOF),
      service.leave(user, circleId),
    ])
    for (const result of results) {
      assert.ok(result.status === "rejected" && NOT_FOUND(result.reason))
    }
  }
})

test("nobody reaches above their role", async () => {
  await fill()
  const before = await roles()
  const attempts = [
    // An admin cannot raise anyone to their level, themselves included.
    service.invite(admin, circleId, outsider.email, "admin"),
    service.changeRole(admin, circleId, viewer.id, "admin"),
    service.changeRole(admin, circleId, admin.id, "owner"),
    service.changeRole(admin, circleId, owner.id, "viewer"),
    service.removeMember(admin, circleId, owner.id),
    service.removeMember(admin, circleId, admin.id),
    service.rename(admin, circleId, "Lain"),
    service.delete(admin, circleId, "Keluarga Mak", PROOF),
    service.transferOwnership(admin, circleId, admin.id, PROOF),
    // Ownership is only ever handed over.
    service.invite(owner, circleId, outsider.email, "owner"),
    service.changeRole(owner, circleId, viewer.id, "owner"),
    service.changeRole(owner, circleId, viewer.id, { $ne: "" }),
    service.changeRole(owner, circleId, owner.id, "viewer"),
    ...[caregiver, viewer].flatMap((user) => [
      service.invite(user, circleId, outsider.email, "viewer"),
      service.changeRole(user, circleId, user.id, "admin"),
      service.removeMember(user, circleId, viewer.id),
      service.transferOwnership(user, circleId, user.id, PROOF),
    ]),
  ]
  for (const result of await Promise.allSettled(attempts)) {
    assert.ok(result.status === "rejected" && FORBIDDEN(result.reason))
  }
  assert.deepEqual(await roles(), before)

  await service.changeRole(admin, circleId, viewer.id, "caregiver")
  await service.removeMember(admin, circleId, caregiver.id)
  assert.equal((await roles()).pemerhati, "caregiver")
  assert.equal(await service.getCircle(caregiver, circleId), undefined)
})

test("a circle always has exactly one owner", async () => {
  await fill()
  await assert.rejects(
    service.leave(owner, circleId),
    code("circle.owner.leaving")
  )
  // Handed to two people at once: one gets it.
  const results = await Promise.allSettled([
    service.transferOwnership(owner, circleId, admin.id, PROOF),
    service.transferOwnership(owner, circleId, viewer.id, PROOF),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  const now = await roles()
  assert.equal(Object.values(now).filter((r) => r === "owner").length, 1)
  assert.equal(now.pemilik, "admin")
  await service.leave(owner, circleId)
  assert.equal((await roles()).pemilik, undefined)
})

test("handing over a circle takes back what the old owner promised", async () => {
  await join(admin, "admin")
  await service.invite(owner, circleId, outsider.email, "admin")
  await service.transferOwnership(owner, circleId, admin.id, PROOF)
  assert.equal(await receive(outsider), undefined)
})

test("nobody is in more circles than their plan has, even all at once", async () => {
  const FULL = code("circle.limit")
  const { circles: limit } = planOf(caregiver)
  const other = await service.create(admin, "Lain")
  await service.invite(owner, circleId, caregiver.email, "viewer")
  await service.invite(admin, other, caregiver.email, "viewer")
  for (let count = 0; count < limit - 1; count++) {
    await service.create(caregiver, `Circle ${count}`)
  }
  const [one, two] = await service.listReceivedInvitations(caregiver)
  const results = await Promise.allSettled([
    service.create(caregiver, "Lebih"),
    service.create(caregiver, "Lebih"),
    service.acceptInvitation(caregiver, one.id),
    service.acceptInvitation(caregiver, two.id),
  ])
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1)
  const mine = await service.listCircles(caregiver)
  assert.equal(mine.length, limit)
  await assert.rejects(service.create(caregiver, "Lebih"), FULL)

  // The invitation is still there once there is room again.
  const [waiting] = await service.listReceivedInvitations(caregiver)
  await assert.rejects(service.acceptInvitation(caregiver, waiting.id), FULL)
  const own = mine.find(({ role }) => role === "owner")!
  await service.delete(caregiver, own.id, own.name, PROOF)
  await service.acceptInvitation(caregiver, waiting.id)
  assert.equal((await service.listCircles(caregiver)).length, limit)
})

test("only the invited email can answer an invitation, and in time", async () => {
  await service.invite(owner, circleId, viewer.email, "viewer")
  const { id } = await receive(viewer)
  await assert.rejects(service.acceptInvitation(outsider, id), OVER)
  await assert.rejects(service.declineInvitation(outsider, id), OVER)
  await db.update(circleInvitations).set({ expiresAt: new Date(1) })
  await assert.rejects(service.acceptInvitation(viewer, id), OVER)
  assert.equal(await receive(viewer), undefined)

  // An expired one does not block a new one, and that one can be declined.
  await service.invite(owner, circleId, viewer.email, "viewer")
  await service.declineInvitation(viewer, (await receive(viewer)).id)
  assert.deepEqual(await roles(), { pemilik: "owner" })
})

test("someone removed or demoted leaves no invitation behind", async () => {
  await join(admin, "admin")
  await service.invite(admin, circleId, outsider.email, "caregiver")
  const { id } = await receive(outsider)
  await service.removeMember(owner, circleId, admin.id)
  await assert.rejects(service.acceptInvitation(outsider, id), OVER)

  await join(admin, "admin")
  await service.invite(admin, circleId, outsider.email, "caregiver")
  await service.changeRole(owner, circleId, admin.id, "viewer")
  assert.equal(await receive(outsider), undefined)
})

test("a role lost after the check stops the change", async () => {
  await fill()
  const repository = new D1CircleRepository(db)
  const ref = (user: AuthUser, role: "admin" | "caregiver") => ({
    circleId,
    userId: user.id,
    displayName: user.displayName,
    role,
  })
  await service.changeRole(owner, circleId, admin.id, "viewer")
  const count = (await history()).length
  const stale = ref(admin, "admin")
  assert.equal(
    await repository.removeMember(stale, ref(caregiver, "caregiver")),
    false
  )
  assert.equal(
    await repository.invite(stale, {
      email: outsider.email,
      role: "viewer",
      expiresAt: new Date(Date.now() + 1000),
    }),
    false
  )
  assert.equal((await roles()).penjaga, "caregiver")
  assert.equal(await receive(outsider), undefined)
  assert.equal((await history()).length, count)
})

test("a deleted circle is erased for everyone, once its name is typed", async () => {
  await join(admin, "admin")
  await service.invite(owner, circleId, viewer.email, "viewer")
  const { id } = await receive(viewer)
  for (const typed of ["", "keluarga mak", undefined, { $ne: "" }]) {
    await assert.rejects(
      service.delete(owner, circleId, typed, PROOF),
      code("circle.delete.name")
    )
  }
  assert.deepEqual(await db.select().from(fileErasures), [])
  await service.delete(owner, circleId, " Keluarga Mak ", PROOF)
  await assert.rejects(service.acceptInvitation(viewer, id), OVER)
  // Not only closed: no row is left, and its pictures are noted for erasing.
  for (const table of [
    circles,
    circleMembers,
    circleInvitations,
    circleEvents,
  ]) {
    assert.deepEqual(await db.select().from(table), [])
  }
  const noted = await db.select().from(fileErasures)
  assert.deepEqual(
    noted.map(({ kind, subjectId }) => [kind, subjectId]),
    [["circle", circleId]]
  )
  for (const user of [owner, admin]) {
    assert.equal(await service.getCircle(user, circleId), undefined)
    assert.deepEqual(await service.listCircles(user), [])
    await assert.rejects(service.leave(user, circleId), NOT_FOUND)
  }
})

test("one circle's ids do not work through another", async () => {
  await fill()
  const own = await service.create(outsider, "Keluarga lain")
  await service.invite(owner, circleId, "baharu@example.com", "viewer")
  const [invitation] = await db.select().from(circleInvitations)
  const changed = code("circle.changed")
  await assert.rejects(service.removeMember(outsider, own, viewer.id), changed)
  await assert.rejects(
    service.changeRole(outsider, own, viewer.id, "admin"),
    changed
  )
  await assert.rejects(
    service.transferOwnership(outsider, own, viewer.id, PROOF),
    changed
  )
  await assert.rejects(
    service.revokeInvitation(outsider, own, invitation.id),
    changed
  )
  assert.equal((await db.select().from(circleInvitations)).length, 1)
})

test("only managers see emails, invitations and history", async () => {
  await fill()
  await service.invite(owner, circleId, outsider.email, "viewer")
  const seen = await service.getCircle(admin, circleId)
  assert.equal((await service.listInvitations(admin, circleId)).length, 1)
  assert.ok((await service.listEvents(admin, circleId)).length > 0)
  assert.ok(seen?.members.every((m) => m.email))
  for (const user of [caregiver, viewer]) {
    const details = await service.getCircle(user, circleId)
    assert.equal(details?.members.length, 4)
    assert.ok(!JSON.stringify(details).includes("@example.com"))
    assert.deepEqual(await service.listInvitations(user, circleId), [])
    assert.deepEqual(await service.listEvents(user, circleId), [])
  }
})

test("leaving unlinks the person that was their account", async () => {
  await join(viewer, "viewer")
  await db
    .insert(persons)
    .values({ circleId, fullName: "Mak", linkedUserId: viewer.id })
  await service.leave(viewer, circleId)
  const [mak] = await db.select().from(persons)
  assert.equal(mak.linkedUserId, null)
  await db.delete(users).where(eq(users.id, viewer.id))
})

test("invitations are not a way to spam, or to block real ones", async (t) => {
  t.mock.method(console, "error", () => {})
  await assert.rejects(
    service.invite(owner, circleId, owner.email, "viewer"),
    code("circle.member.exists")
  )
  await service.invite(owner, circleId, "baharu@example.com", "viewer")
  await assert.rejects(
    service.invite(owner, circleId, "baharu@example.com", "viewer"),
    code("circle.invitation.exists")
  )
  const repository = new D1CircleRepository(db)
  for (let i = 0; i < 6; i++) {
    const id = (await repository.create(`Circle ${i}`, outsider.id, 9))!
    await service.invite(outsider, id, viewer.email, "viewer")
  }
  assert.equal(mails.filter((mail) => mail.to === viewer.email).length, 5)
  // No more email that day, but the invitation is there.
  assert.equal(
    await service.invite(owner, circleId, viewer.email, "viewer"),
    false
  )
  assert.equal((await service.listReceivedInvitations(viewer)).length, 7)
})

test("circle names cannot be empty, hidden or official", async () => {
  for (const name of [" ", "\u200b", "Kasih Bersama", "x".repeat(61), null]) {
    await assert.rejects(
      service.create(owner, name),
      code("circle.name.invalid")
    )
  }
  await service.rename(owner, circleId, "Keluarga Haji Omar")
  assert.equal((await db.select().from(circles))[0].name, "Keluarga Haji Omar")
  assert.equal((await db.select().from(circleMembers)).length, 1)
})

test("everyone keeps their own order of circles", async () => {
  await join(viewer, "viewer")
  const second = await service.create(owner, "Aaa")
  const third = await service.create(owner, "Bbb")
  const names = async (user: AuthUser) =>
    (await service.listCircles(user)).map(({ name }) => name)
  assert.deepEqual(await names(owner), ["Aaa", "Bbb", "Keluarga Mak"])

  await service.reorder(owner, [third, circleId, second])
  assert.deepEqual(await names(owner), ["Bbb", "Keluarga Mak", "Aaa"])
  // A new one goes last. Someone else's circle is ignored, not joined.
  await new D1CircleRepository(db).create("Aa", owner.id, 9)
  assert.deepEqual(await names(owner), ["Bbb", "Keluarga Mak", "Aaa", "Aa"])
  await service.reorder(viewer, [second, circleId])
  assert.deepEqual(await names(viewer), ["Keluarga Mak"])
  assert.deepEqual(await names(owner), ["Bbb", "Keluarga Mak", "Aaa", "Aa"])

  for (const bad of [null, "x", [1], [{}], Array(501).fill("x")]) {
    await assert.rejects(
      service.reorder(owner, bad),
      code("circle.order.invalid")
    )
  }
})

test("a colour is each person's own, for circles they are in", async () => {
  const colors = async (user: AuthUser) =>
    (await service.listCircles(user)).map(({ name, color }) => [name, color])
  await service.setColor(owner, circleId, "pink")
  assert.ok(
    (await colors(owner)).some(([name, color]) => name && color === "pink")
  )
  assert.ok((await colors(viewer)).every(([, color]) => color === null))

  const theirs = await service.create(viewer, "Zzz")
  await service.setColor(owner, theirs, "blue")
  assert.ok((await colors(viewer)).every(([, color]) => color === null))
  for (const bad of ["black", null, ["pink"], "pink'; drop table circles"]) {
    await assert.rejects(
      service.setColor(owner, circleId, bad),
      code("circle.color.invalid")
    )
  }
  await service.setIcon(owner, circleId, "heart")
  await service.setIcon(owner, theirs, "star")
  const icons = async (user: AuthUser) =>
    (await service.listCircles(user)).map(({ icon }) => icon)
  assert.ok((await icons(owner)).includes("heart"))
  assert.ok((await icons(viewer)).every((icon) => icon === null))
  await assert.rejects(
    service.setIcon(owner, circleId, "<svg>"),
    code("circle.icon.invalid")
  )
})

test("sent again after a lost signal, it is still one circle, also the last allowed", async () => {
  const id = crypto.randomUUID()
  assert.equal(await service.create(owner, "Kedua", id), id)
  assert.equal(await service.create(owner, "Kedua", id), id)
  await service.create(owner, "Ketiga")
  assert.equal(await service.create(owner, "Kedua", id), id)
  assert.equal((await service.listCircles(owner)).length, 3)
})

test("an open phone alone cannot erase a circle, nor hand it over to do so", async () => {
  await join(admin, "admin")
  for (const proof of [{}, null, { password: "teka", code: "" }]) {
    await assert.rejects(
      service.delete(owner, circleId, "Keluarga Mak", proof),
      UNPROVEN
    )
    await assert.rejects(
      service.transferOwnership(owner, circleId, admin.id, proof),
      UNPROVEN
    )
  }
  assert.deepEqual(await roles(), { pemilik: "owner", pentadbir: "admin" })
  assert.deepEqual(await db.select().from(fileErasures), [])
})

test("nobody can fill the history without end", async () => {
  await db.insert(rateLimits).values({
    key: `circle:change:${owner.id}`,
    count: 499,
    resetsAt: new Date(Date.now() + 60_000),
  })
  await service.rename(owner, circleId, "Keluarga Satu")
  await assert.rejects(
    service.rename(owner, circleId, "Keluarga Dua"),
    code("rate_limit.exceeded")
  )
})
