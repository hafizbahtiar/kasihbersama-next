import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { globSync, mkdtempSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { after, test } from "node:test"

const folder = mkdtempSync(join(tmpdir(), "db-script-"))
after(() => rmSync(folder, { recursive: true, force: true }))

function db(...args) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      "scripts/db.mjs",
      ...args,
      `--persist-to=${folder}/state`,
      `--backups=${folder}/backups`,
    ],
    {
      encoding: "utf8",
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    }
  )
  return { status, output: stdout + stderr }
}

function read(sql) {
  const [path] = globSync(
    `${folder}/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite`
  ).filter((name) => !name.endsWith("metadata.sqlite"))
  const local = new DatabaseSync(path)
  try {
    return local.prepare(sql).all()
  } finally {
    local.close()
  }
}
const schema = () =>
  read(
    "SELECT name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite%' AND name NOT LIKE '_cf%' ORDER BY name"
  )
const names = () => read("SELECT display_name FROM users")

test("up, down, reset and restore, never without a backup or on the live one", () => {
  assert.equal(db("down").status, 1)
  assert.equal(db("up").status, 0)
  const full = schema()
  assert.ok(full.some(({ name }) => name === "users_suspended"))
  read(
    "INSERT INTO users (id, email, display_name, created_at) VALUES ('u', 'a@b.c', 'Along', 1)"
  )

  // Nobody at the keyboard to ask, so nothing happens.
  for (const command of ["down", "reset"]) {
    assert.equal(db(command).status, 1)
    const live = db(command, "--yes", "--remote")
    assert.equal(live.status, 1)
    assert.match(live.output, /local database only/)
  }
  assert.equal(names().length, 1)

  assert.equal(db("reset", "--yes").status, 0)
  assert.deepEqual(schema(), full)
  assert.equal(names().length, 0)

  const [saved] = globSync(`${folder}/backups/*.sqlite`)
  assert.equal(statSync(saved).mode & 0o777, 0o600)
  assert.equal(db("restore", saved, "--yes").status, 0)
  assert.deepEqual(schema(), full)
  assert.equal(names()[0].display_name, "Along")

  // One at a time, newest first. Only undoing the first one empties it.
  const applied = read("SELECT name FROM d1_migrations")
  for (let left = applied.length; left > 1; left--) {
    assert.equal(db("down", "--yes").status, 0)
    assert.equal(names()[0].display_name, "Along")
  }
  assert.equal(db("down", "--yes").status, 0)
  assert.equal(schema().length, 0)
  assert.equal(db("up").status, 0)
  assert.deepEqual(schema(), full)
})
