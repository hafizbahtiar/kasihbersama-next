import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { test } from "node:test"

test("takes the keys out of a build, and stops when one is left", (t) => {
  const folder = mkdtempSync(join(tmpdir(), "build-"))
  t.after(() => rmSync(folder, { recursive: true }))
  const clean = () =>
    spawnSync(process.execPath, [resolve("scripts/clean-build.mjs")], {
      cwd: folder,
      encoding: "utf8",
    })
  const env = "APP_URL=https://a.example\nSOME_KEY=hidden-1\nEMPTY=\n"
  const copied = join(folder, ".open-next/cloudflare/next-env.mjs")
  const server = join(folder, ".open-next/server")
  mkdirSync(join(folder, ".open-next/cloudflare"), { recursive: true })
  mkdirSync(server)
  writeFileSync(join(folder, ".env"), env)

  // OpenNext no longer writes it where it did: better no deploy than a leak.
  assert.equal(clean().status, 1)

  writeFileSync(copied, 'export const production = {"SOME_KEY":"hidden-1"};')
  writeFileSync(join(server, ".env"), env)
  writeFileSync(join(server, "page.js"), '"https://a.example"')
  assert.equal(clean().status, 0)
  assert.doesNotMatch(readFileSync(copied, "utf8"), /hidden/)
  assert.ok(!existsSync(join(server, ".env")))
  assert.equal(readFileSync(join(folder, ".env"), "utf8"), env)

  // Behind a link, and beside links that go in a circle or nowhere.
  const outside = join(folder, "outside")
  mkdirSync(outside)
  writeFileSync(join(outside, "lib.js"), '"hidden-1"')
  writeFileSync(join(outside, ".env"), env)
  symlinkSync(join(folder, ".env"), join(server, ".env"))
  symlinkSync(server, join(server, "again"))
  symlinkSync(join(folder, "gone"), join(server, "gone"))
  assert.equal(clean().status, 0)
  assert.ok(!existsSync(join(server, ".env")))
  assert.equal(readFileSync(join(folder, ".env"), "utf8"), env)
  symlinkSync(join(outside, "lib.js"), join(server, "lib.js"))
  assert.match(clean().stderr, /SOME_KEY in .*lib\.js/)
  rmSync(join(server, "lib.js"))

  writeFileSync(join(server, "page.js"), 'const key = "hidden-1"')
  const { status, stdout, stderr } = clean()
  assert.equal(status, 1)
  assert.match(stderr, /SOME_KEY in .*page\.js/)
  assert.doesNotMatch(stdout + stderr, /hidden/)
})
