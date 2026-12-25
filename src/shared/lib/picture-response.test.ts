import assert from "node:assert/strict"
import { test } from "node:test"

import { pictureResponse } from "./picture-response.ts"

const picture = new ArrayBuffer(4)
const asking = (tag?: string) =>
  new Request("https://app.example/x", {
    headers: tag ? { "If-None-Match": tag } : {},
  })

test("a private picture is never shown again without asking us", async () => {
  const receipt = pictureResponse(asking(), picture)
  assert.equal(receipt.headers.get("Cache-Control"), "private, no-store")
  assert.equal((await receipt.arrayBuffer()).byteLength, 4)

  const avatar = pictureResponse(asking('"other"'), picture, "a1")
  assert.equal(avatar.status, 200)
  assert.equal(avatar.headers.get("Cache-Control"), "private, no-cache")
  assert.equal(pictureResponse(asking('W/"a1"'), picture, "a1").status, 304)

  // Access ended: the copy the browser kept does not help.
  const gone = pictureResponse(asking('"a1"'), undefined, "a1")
  assert.equal(gone.status, 404)
  assert.equal(gone.headers.get("Cache-Control"), "no-store")
})
