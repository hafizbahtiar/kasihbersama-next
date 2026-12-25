import assert from "node:assert/strict"
import { test } from "node:test"

import { readJpeg } from "./read-jpeg.ts"
import { testJpeg } from "./test-jpeg.ts"

test("only a JPEG that can be shown safely is accepted", async () => {
  assert.ok(await readJpeg(testJpeg({ width: 3000, height: 4000 })))
  for (const wrong of [
    null,
    "x",
    new Blob([]),
    new Blob(["<svg onload=alert(1)>"]),
    // Begins as one, and is something else.
    new Blob([new Uint8Array([0xff, 0xd8, 0xff]), "<script>".repeat(9)]),
    new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]), "x".repeat(99)]),
    // Small to send, and gigabytes once opened.
    testJpeg({ width: 65_000, height: 65_000 }),
    testJpeg({ width: 0 }),
    testJpeg({ size: 2_500_000 }),
  ]) {
    assert.equal(await readJpeg(wrong), undefined)
  }
})
