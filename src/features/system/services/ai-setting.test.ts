import assert from "node:assert/strict"
import { after, before, test } from "node:test"

import { AiError } from "../../../infrastructure/ai/ai-model.ts"
import { AiSettings } from "../../../infrastructure/ai/ai-settings.ts"
import {
  AI_PROVIDERS,
  asChoice,
  DEFAULT_CHOICE,
  type AiSetting,
} from "../../../infrastructure/ai/models.ts"
import type { Database } from "../../../infrastructure/database/client.ts"
import {
  aiSettings,
  systemEvents,
  users,
} from "../../../infrastructure/database/schema/index.ts"
import { createTestDatabase } from "../../../infrastructure/database/test-database.ts"
import { testJpeg } from "../../../shared/lib/test-jpeg.ts"
import type { AuthUser } from "../../auth/types/auth.ts"
import { testReceiptReading } from "../../tasks/services/receipt-trial.ts"
import { checkAiModels } from "./ai-health.ts"
import { AiSettingService } from "./ai-setting-service.ts"

let db: Database
let dispose: () => Promise<void>
let service: AiSettingService

const admin = { id: "x", isSuperAdmin: true } as AuthUser
const anyone = { id: "y", isSuperAdmin: false } as AuthUser
const code = (expected: string) => (error: unknown) =>
  (error as { code?: string }).code === expected
const luna: AiSetting = {
  isActive: true,
  provider: "commandcode",
  model: "gpt-6-luna",
  reasoning: "medium",
}

before(async () => {
  ;({ db, dispose } = await createTestDatabase())
  await db
    .insert(users)
    .values({ id: admin.id, email: "x@example.com", displayName: "x" })
  service = new AiSettingService(new AiSettings(db))
})
after(() => dispose())

test("only a super admin sees or changes it, and only to what is offered", async () => {
  assert.deepEqual(await service.list(admin), [
    { use: "receipt", ...DEFAULT_CHOICE, isActive: true },
  ])
  await assert.rejects(service.list(anyone), code("system.forbidden"))
  await assert.rejects(
    service.save(anyone, "receipt", luna),
    code("system.forbidden")
  )
  for (const [use, wrong] of [
    ["chat", luna],
    ["toString", luna],
    ["receipt", null],
    ["receipt", { ...luna, provider: "constructor" }],
    ["receipt", { ...luna, model: "gpt-9" }],
    // It cannot be told not to think.
    ["receipt", { ...luna, reasoning: "off" }],
  ] as const) {
    await assert.rejects(
      service.save(admin, use, wrong),
      code("ai.choice.invalid")
    )
  }
  await service.save(admin, "receipt", luna)
  await service.save(admin, "receipt", { ...luna, isActive: false })
  assert.deepEqual(await service.list(admin), [
    { use: "receipt", ...luna, isActive: false },
  ])
  assert.deepEqual(
    (await db.select().from(systemEvents))
      .map(({ actorId, subject }) => `${actorId} ${subject}`)
      .sort(),
    ["x receipt: commandcode gpt-6-luna medium", "x receipt: off"]
  )
})

test("a model that left the list gives way to the default, still off", async () => {
  await db.update(aiSettings).set({ model: "gone" })
  for (const wrong of [{ reasoning: "endless" }, { model: "" }]) {
    await assert.rejects(db.update(aiSettings).set(wrong))
  }
  assert.deepEqual(await new AiSettings(db).get("receipt"), {
    ...DEFAULT_CHOICE,
    isActive: false,
  })
  assert.ok(asChoice("receipt", DEFAULT_CHOICE))
  const { models } = AI_PROVIDERS.commandcode
  assert.equal(new Set(models.map(({ id }) => id)).size, models.length)
})

test("a test is for super admins, and says why it failed", async () => {
  const picture = testJpeg()
  const limiter = { allow: async () => true }
  const answers = (complete: () => Promise<string>) => ({ complete })
  const good = answers(async () => '{"is_receipt": true, "total": 5}')
  await assert.rejects(
    testReceiptReading(anyone, good, picture, limiter),
    code("system.forbidden")
  )
  await assert.rejects(
    testReceiptReading(admin, undefined, picture, limiter),
    code("ai.key.missing")
  )
  const result = await testReceiptReading(admin, good, picture, limiter)
  assert.equal(result.draft.amount, "5.00")
  await assert.rejects(
    testReceiptReading(
      admin,
      answers(() => Promise.reject(new AiError("x", 402))),
      picture,
      limiter
    ),
    /Kredit/
  )
  await assert.rejects(
    testReceiptReading(
      admin,
      answers(async () => '{"is_receipt": false}'),
      picture,
      limiter
    ),
    code("receipt.read.not_receipt")
  )
})

test("a check asks each model once, and says what is wrong", async () => {
  const limiter = { allow: async () => true }
  const createModel = ({ model }: { model: string }) =>
    model === "gpt-6-luna"
      ? undefined
      : {
          async complete() {
            if (model.startsWith("google/")) {
              throw new AiError("x", 403)
            }
            if (model.startsWith("Qwen/")) {
              throw new AiError("x")
            }
            return "OK"
          },
        }
  await assert.rejects(
    checkAiModels(anyone, { createModel, limiter }, "receipt"),
    code("system.forbidden")
  )
  await assert.rejects(
    checkAiModels(
      admin,
      { createModel, limiter: { allow: async () => false } },
      "receipt"
    ),
    code("rate_limit.exceeded")
  )
  // Every model asked counts, not every press of the button.
  let left = AI_PROVIDERS.commandcode.models.length - 1
  await assert.rejects(
    checkAiModels(
      admin,
      { createModel, limiter: { allow: async () => left-- > 0 } },
      "receipt"
    ),
    code("rate_limit.exceeded")
  )
  const health = await checkAiModels(admin, { createModel, limiter }, "receipt")
  const problem = (start: string) =>
    health.find(({ model }) => model.startsWith(start))?.problem
  assert.equal(health.length, AI_PROVIDERS.commandcode.models.length)
  assert.equal(problem("deepseek/"), null)
  assert.match(problem("gpt-6")!, /kunci API/)
  assert.match(problem("google/")!, /pelan/)
  assert.match(problem("Qwen/")!, /lambat/)

  const one = await checkAiModels(
    admin,
    { createModel, limiter },
    "receipt",
    DEFAULT_CHOICE
  )
  assert.deepEqual(
    one.map(({ model, problem }) => [model, problem]),
    [[DEFAULT_CHOICE.model, null]]
  )
  await assert.rejects(
    checkAiModels(admin, { createModel, limiter }, "receipt", {
      ...DEFAULT_CHOICE,
      model: "gpt-9",
    }),
    code("ai.choice.invalid")
  )
})
