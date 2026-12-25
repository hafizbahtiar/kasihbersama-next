// npm run db:up | db:status | db:down | db:reset | db:backup | db:restore
// All are for the local database. The live one has db:up:remote and
// db:status:remote.
// Wrangler applies migrations. It cannot undo one, so the rest is done here, on
// the local database only: the live one is never rolled back or emptied.
import { spawnSync } from "node:child_process"
import {
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  chmodSync,
  mkdtempSync,
  renameSync,
  rmSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { backup, DatabaseSync } from "node:sqlite"
import { createInterface } from "node:readline/promises"
import { parseArgs } from "node:util"
import { getPlatformProxy } from "wrangler"

const ROLLBACKS = "src/infrastructure/database/rollbacks"

const {
  values,
  positionals: [command, file],
} = parseArgs({
  allowPositionals: true,
  options: {
    remote: { type: "boolean", default: false },
    yes: { type: "boolean", default: false },
    // For the test of this script.
    "persist-to": { type: "string", default: ".wrangler/state" },
    backups: { type: "string", default: "backups" },
  },
})

function stop(message) {
  console.error(message)
  process.exit(1)
}

function wrangler(...args) {
  const place = values.remote
    ? ["--remote"]
    : ["--local", "--persist-to", values["persist-to"]]
  const { status } = spawnSync(
    "npx",
    ["wrangler", "d1", "migrations", ...args, "DB", ...place],
    { stdio: "inherit" }
  )
  if (status !== 0) {
    process.exit(status ?? 1)
  }
}

function openLocal() {
  const found = globSync(
    join(values["persist-to"], "v3/d1/miniflare-D1DatabaseObject/*.sqlite")
  ).filter((path) => !path.endsWith("metadata.sqlite"))
  if (found.length !== 1) {
    stop(
      found.length
        ? `Found ${found.length} local databases, expected one:\n${found.join("\n")}`
        : "There is no local database yet. Run: npm run db:up"
    )
  }
  const db = new DatabaseSync(found[0])
  db.exec("PRAGMA busy_timeout = 5000")
  return db
}

/** The local bucket that holds the pictures. */
async function withFiles(work) {
  // Quiet: it warns about secrets that only the live site needs.
  const level = process.env.WRANGLER_LOG
  process.env.WRANGLER_LOG = "error"
  const { env, dispose } = await getPlatformProxy({
    persist: { path: join(values["persist-to"], "v3") },
    remoteBindings: false,
  })
  try {
    return await work(env.FILES)
  } finally {
    await dispose()
    if (level === undefined) {
      delete process.env.WRANGLER_LOG
    } else {
      process.env.WRANGLER_LOG = level
    }
  }
}

async function keysIn(bucket) {
  const keys = []
  let page
  do {
    page = await bucket.list({ cursor: page?.cursor })
    keys.push(...page.objects.map(({ key }) => key))
  } while (page.truncated)
  return keys
}

/**
 * One file: the database, and the pictures in a table of their own, `_files`.
 * It holds password hashes and private data, so only its owner reads it.
 */
async function save(db) {
  mkdirSync(values.backups, { recursive: true, mode: 0o700 })
  const stamp = new Date().toISOString().replace(/[:.]/g, "-")
  const path = join(values.backups, `${stamp}.sqlite`)
  // It gets its real name only when everything is in it.
  const partial = `${path}.partial`
  await backup(db, partial)
  chmodSync(partial, 0o600)
  const copy = new DatabaseSync(partial)
  // Otherwise opening it later leaves -wal and -shm files beside it.
  copy.exec("PRAGMA journal_mode = DELETE")
  copy.exec("CREATE TABLE _files (key TEXT PRIMARY KEY, content BLOB NOT NULL)")
  const add = copy.prepare("INSERT INTO _files VALUES (?, ?)")
  const count = await withFiles(async (bucket) => {
    const keys = await keysIn(bucket)
    for (const key of keys) {
      const found = await bucket.get(key)
      // Null when someone changed their picture a moment ago.
      if (found) {
        add.run(key, new Uint8Array(await found.arrayBuffer()))
      }
    }
    return keys.length
  })
  copy.close()
  renameSync(partial, path)
  console.log(`Backup: ${path} (database, pictures: ${count})`)
}

/** Nothing is removed until the new database, which no longer needs it, is in place. */
async function putBack(source, target) {
  const hasFiles = source
    .prepare("SELECT 1 FROM sqlite_master WHERE name = '_files'")
    .get()
  if (!hasFiles) {
    await backup(source, target)
    console.log("This backup is from before pictures were saved. Yours stay.")
    return
  }
  const folder = mkdtempSync(join(tmpdir(), "kasihbersama-restore-"))
  try {
    const path = join(folder, "database.sqlite")
    await backup(source, path)
    const plain = new DatabaseSync(path)
    plain.exec("DROP TABLE _files")
    plain.exec("VACUUM")
    await withFiles(async (bucket) => {
      const kept = new Set()
      for (const row of source.prepare("SELECT * FROM _files").iterate()) {
        await bucket.put(row.key, row.content)
        kept.add(row.key)
      }
      await backup(plain, target)
      const extra = (await keysIn(bucket)).filter((key) => !kept.has(key))
      for (const key of extra) {
        await bucket.delete(key)
      }
      console.log(`Pictures: ${kept.size}`)
    })
    plain.close()
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

async function confirm(question) {
  if (values.yes) {
    return
  }
  if (!process.stdin.isTTY) {
    stop(`${question} Add "-- --yes" to agree.`)
  }
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  })
  const answer = await prompt.question(`${question} (y/N) `)
  prompt.close()
  if (answer.trim().toLowerCase() !== "y") {
    stop("Nothing was changed.")
  }
}

/** All of it or none, and only when every link still points at something. */
function change(db, work) {
  db.exec("PRAGMA foreign_keys = OFF")
  db.exec("BEGIN IMMEDIATE")
  try {
    work()
    if (db.prepare("PRAGMA foreign_key_check").all().length) {
      throw new Error("Some rows would point at rows that are gone.")
    }
    db.exec("COMMIT")
  } catch (error) {
    db.exec("ROLLBACK")
    stop(`Nothing was changed. ${error.message}`)
  }
}

function empty(db) {
  const tables = db
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'"
    )
    .all()
  for (const { name } of tables) {
    db.exec(`DROP TABLE "${name}"`)
  }
}

const REFILL =
  "It is empty now. Fill it with:\n  npm run db:seed:system\n  npm run db:seed:superadmin -- --email <email> --name <name>"

const commands = {
  up: () => wrangler("apply"),
  status: () => wrangler("list"),
  async backup() {
    await save(openLocal())
  },
  async down() {
    const db = openLocal()
    const applied = db
      .prepare("SELECT name FROM d1_migrations ORDER BY id")
      .all()
    const last = applied.at(-1)?.name
    if (!last) {
      stop("No migration has been applied.")
    }
    const isFirst = applied.length === 1
    const path = join(ROLLBACKS, last)
    if (!isFirst && !existsSync(path)) {
      stop(`Write the SQL that undoes ${last} in ${path} first.`)
    }
    await confirm(
      isFirst
        ? `Undo ${last}? It is the first, so every table and all local data goes.`
        : `Undo ${last}?`
    )
    await save(db)
    change(db, () => {
      if (isFirst) {
        empty(db)
      } else {
        db.exec(readFileSync(path, "utf8"))
        db.prepare("DELETE FROM d1_migrations WHERE name = ?").run(last)
      }
    })
    console.log(`Undone: ${last}. Apply it again with: npm run db:up`)
  },
  async reset() {
    const db = openLocal()
    await confirm("Delete all local data and build the tables again?")
    await save(db)
    change(db, () => empty(db))
    db.close()
    wrangler("apply")
    console.log(REFILL)
  },
  async restore() {
    if (!file || !existsSync(file)) {
      stop("Usage: npm run db:restore -- backups/<file>.sqlite")
    }
    const source = new DatabaseSync(resolve(file), { readOnly: true })
    try {
      source.prepare("SELECT name FROM d1_migrations").all()
    } catch {
      stop(`${file} is not a backup of this database.`)
    }
    const db = openLocal()
    await confirm(`Replace all local data with ${file}?`)
    await save(db)
    const target = db.location()
    db.close()
    await putBack(source, target)
    console.log(`Restored: ${file}`)
  },
}

const run = commands[command]
if (!run) {
  stop(`Usage: node scripts/db.mjs ${Object.keys(commands).join(" | ")}`)
}
if (values.remote && command !== "up" && command !== "status") {
  stop(
    `"${command}" is for the local database only. Correct the live one with a new migration, or go back in time: npx wrangler d1 time-travel --help`
  )
}
console.log(`Database: ${values.remote ? "LIVE (remote)" : "local"}`)
await run()
