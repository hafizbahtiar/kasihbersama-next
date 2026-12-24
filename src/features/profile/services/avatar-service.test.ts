import assert from "node:assert/strict"
import { after, before, beforeEach, test } from "node:test"
import { eq } from "drizzle-orm"

import type { Database } from "../../../infrastructure/database/client.ts"
import { RateLimiter } from "../../../infrastructure/database/rate-limiter.ts"
import {
  circleMembers,
  circles,
  rateLimits,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { FileStore } from "../../../infrastructure/storage/file-store.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { D1AvatarRepository } from "../repositories/d1-avatar-repository.ts"
import { AvatarService } from "./avatar-service.ts"

let db: Database
let bucket: CloudflareEnv["FILES"]
let dispose: () => Promise<void>
let service: AvatarService
let owner: AuthUser
let stranger: AuthUser

const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const addUser = async (name: string): Promise<AuthUser> => {
  const [row] = await db
    .insert(users)
    .values({ email: `${name}@example.com`, displayName: name })
    .returning()
  return { ...row, isSuperAdmin: false }
}
/** As a new request sees them. */
const again = async (user: AuthUser) => ({
  ...user,
  avatarId: (await db.select().from(users).where(eq(users.id, user.id)))[0]
    .avatarId,
})
const picture = (last = 1, size = 4) => {
  const bytes = new Uint8Array(size)
  bytes.set([0xff, 0xd8, 0xff, last])
  return new Blob([bytes])
}
const stored = async () => (await bucket.list()).objects.length

before(async () => {
  ;({ db, bucket, dispose } = await createTestDatabase())
})
after(() => dispose())

beforeEach(async () => {
  await db.delete(circles)
  await db.batch([db.delete(users), db.delete(rateLimits)])
  for (const { key } of (await bucket.list()).objects) {
    await bucket.delete(key)
  }
  service = new AvatarService({
    repository: new D1AvatarRepository(db),
    files: new FileStore(bucket),
    limiter: new RateLimiter(db),
  })
  owner = await addUser("pemilik")
  stranger = { ...(await addUser("orang-luar")), isSuperAdmin: true }
})

test("a new picture replaces the old file, and removing leaves none", async () => {
  await service.save(owner, picture(1))
  const first = await again(owner)
  await service.save(first, picture(2))
  const second = await again(owner)
  assert.notEqual(second.avatarId, first.avatarId)
  assert.equal(await stored(), 1)
  assert.equal(await service.read(owner, first.avatarId!), undefined)
  const content = await service.read(owner, second.avatarId!)
  assert.equal(new Uint8Array(content!)[3], 2)

  // Another tab, which still knows the first one.
  await assert.rejects(service.save(first, picture(3)), code("avatar.changed"))
  await assert.rejects(service.remove(first), code("avatar.changed"))
  assert.equal(await stored(), 1)

  await service.remove(second)
  assert.equal((await again(owner)).avatarId, null)
  assert.equal(await stored(), 0)
})

test("only people in a circle with them see it", async () => {
  await service.save(owner, picture())
  const { avatarId } = await again(owner)
  const sees = async () =>
    (await service.read(stranger, avatarId!)) !== undefined
  assert.equal(await sees(), false)

  const [circle, other] = await db
    .insert(circles)
    .values([{ name: "Keluarga" }, { name: "Lain" }])
    .returning()
  await db.insert(circleMembers).values([
    { circleId: circle.id, userId: owner.id, role: "owner" },
    { circleId: other.id, userId: stranger.id, role: "owner" },
  ])
  assert.equal(await sees(), false)
  await db
    .insert(circleMembers)
    .values({ circleId: circle.id, userId: stranger.id, role: "viewer" })
  assert.equal(await sees(), true)
  await db
    .update(circles)
    .set({ deletedAt: new Date() })
    .where(eq(circles.id, circle.id))
  assert.equal(await sees(), false)
})

test("only small JPEGs are kept", async () => {
  for (const wrong of [
    null,
    "x",
    new Blob([]),
    new Blob(["<svg onload=alert(1)>"]),
    picture(1, 800_001),
  ]) {
    await assert.rejects(service.save(owner, wrong), code("avatar.invalid"))
  }
  assert.equal(await stored(), 0)
})
