import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { globSync, mkdtempSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { after, test } from "node:test"
import { getPlatformProxy } from "wrangler"

const folder = mkdtempSync(join(tmpdir(), "db-script-"))
after(() => rmSync(folder, { recursive: true, force: true }))

const stateOf = (name) => join(folder, name)

async function inBucket(state, work) {
  const { env, dispose } = await getPlatformProxy({
    persist: { path: join(stateOf(state), "v3") },
    remoteBindings: false,
  })
  try {
    return await work(env.FILES)
  } finally {
    await dispose()
  }
}
const picturesIn = (state) =>
  inBucket(state, async (bucket) => {
    const { objects } = await bucket.list()
    return Promise.all(
      objects.map(async ({ key }) => [
        key,
        Buffer.from(await (await bucket.get(key)).arrayBuffer()).toString(
          "hex"
        ),
      ])
    )
  })

const db = (...args) => dbIn("state", ...args)
function dbIn(state, ...args) {
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [
      "scripts/db.mjs",
      ...args,
      `--persist-to=${stateOf(state)}`,
      `--backups=${folder}/backups`,
    ],
    {
      encoding: "utf8",
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
    }
  )
  return { status, output: stdout + stderr }
}

function read(sql, state = "state") {
  const [path] = globSync(
    `${stateOf(state)}/v3/d1/miniflare-D1DatabaseObject/*.sqlite`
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

test("a backup brings the pictures back too, even into an empty copy", async () => {
  assert.equal(dbIn("old", "up").status, 0)
  read(
    "INSERT INTO users (id, email, display_name, avatar_id, created_at) VALUES ('u', 'a@b.c', 'Along', 'one', 1)",
    "old"
  )
  await inBucket("old", async (bucket) => {
    await bucket.put("avatars/one", new Uint8Array([0, 255, 7]))
  })
  const saved = dbIn("old", "backup")
  assert.match(saved.output, /pictures: 1/)
  const [, path] = saved.output.match(/Backup: (\S+)/)
  assert.equal(statSync(path).mode & 0o777, 0o600)
  assert.deepEqual(globSync(`${folder}/backups/*{partial,wal,shm}*`), [])

  assert.equal(dbIn("new", "up").status, 0)
  await inBucket("new", async (bucket) => {
    await bucket.put("avatars/later", "x")
  })
  assert.equal(dbIn("new", "restore", path, "--yes").status, 0)
  assert.deepEqual(
    read("SELECT display_name, avatar_id FROM users", "new").map(Object.values),
    [["Along", "one"]]
  )
  assert.deepEqual(await picturesIn("new"), [["avatars/one", "00ff07"]])
  const extra = read(
    "SELECT name FROM sqlite_master WHERE name = '_files'",
    "new"
  )
  assert.equal(extra.length, 0)

  // Puts back one that is missing, but not one whose owner took it away.
  await inBucket("new", (bucket) => bucket.delete("avatars/one"))
  read("UPDATE users SET avatar_id = NULL", "new")
  assert.match(
    dbIn("new", "pictures", path, "--yes").output,
    /missing: 0, in this backup: 0/
  )
  assert.deepEqual(await picturesIn("new"), [])
  read("UPDATE users SET avatar_id = 'one'", "new")
  assert.equal(dbIn("new", "pictures", path).status, 1)
  assert.equal(dbIn("new", "pictures", path, "--yes").status, 0)
  assert.deepEqual(await picturesIn("new"), [["avatars/one", "00ff07"]])

  // A backup made before pictures were saved says nothing about them.
  const before = new DatabaseSync(path)
  before.exec("DROP TABLE _files")
  before.close()
  assert.equal(dbIn("new", "restore", path, "--yes").status, 0)
  assert.equal((await picturesIn("new")).length, 1)
})
