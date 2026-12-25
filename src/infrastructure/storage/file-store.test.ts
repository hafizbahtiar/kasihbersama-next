import assert from "node:assert/strict"
import { test } from "node:test"

import type { R2Bucket } from "@cloudflare/workers-types"

import { FileStore } from "./file-store.ts"

test("a file is deleted although the storage fails for a moment", async () => {
  let failures = 2
  const deleted: string[] = []
  const store = new FileStore({
    delete: async (key: string) => {
      if (failures-- > 0) {
        throw new Error("R2")
      }
      deleted.push(key)
    },
  } as unknown as R2Bucket)
  await store.delete("a")
  assert.deepEqual(deleted, ["a"])
  // Down for good: told, and not tried for ever.
  failures = 99
  await assert.rejects(store.delete("b"), /R2/)
  assert.equal(failures, 96)
})
