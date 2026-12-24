// npm run db:seed:system[:remote]
// Fills the lists only super admins change: vehicle brands, models and variants,
// and postcodes. Safe to run again: it only adds what is missing, and never undoes a
// new name or a row that was switched off.
//
// scripts/data/vehicles.json: brands and models registered from 2000 to 2026,
// counted from JPJ's records. scripts/data/postcodes.csv: MCMC's list, from
// https://storage.data.gov.my/dictionaries/postcodes.csv. Both are published at
// https://data.gov.my under CC BY 4.0.
//
// scripts/data/variants.json: names alone, gathered in December 2026 from the
// makers' Malaysian sites, Wikipedia and launch news. JPJ publishes none, so it
// is not complete: super admins add the rest.
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const read = (file) =>
  readFileSync(new URL(`./data/${file}`, import.meta.url), "utf8")
const quote = (text) => `'${text.replaceAll("'", "''")}'`
/** The same row has the same id every time, whatever it is called by now. */
const idOf = (...parts) =>
  quote(createHash("sha256").update(parts.join("/")).digest("hex").slice(0, 32))
const now = Date.now()
const variants = JSON.parse(read("variants.json"))
const statements = []

for (const [type, brands] of Object.entries(
  JSON.parse(read("vehicles.json"))
)) {
  for (const [brand, models] of Object.entries(brands)) {
    const brandId = idOf(type, brand)
    statements.push(
      `INSERT INTO vehicle_brands (id, type, name, created_at) VALUES (${brandId}, ${quote(type)}, ${quote(brand)}, ${now}) ON CONFLICT DO NOTHING`
    )
    for (const model of models) {
      // By name too: a super admin may have added this brand by hand.
      statements.push(
        `INSERT INTO vehicle_models (id, brand_id, name, created_at) SELECT ${idOf(type, brand, model)}, id, ${quote(model)}, ${now} FROM vehicle_brands WHERE id = ${brandId} OR (type = ${quote(type)} AND lower(name) = lower(${quote(brand)})) ORDER BY id = ${brandId} DESC LIMIT 1 ON CONFLICT DO NOTHING`
      )
      const modelId = idOf(type, brand, model)
      for (const variant of variants[type]?.[brand]?.[model] ?? []) {
        statements.push(
          `INSERT INTO vehicle_variants (id, model_id, name, created_at) SELECT ${idOf(type, brand, model, variant)}, vehicle_models.id, ${quote(variant)}, ${now} FROM vehicle_models JOIN vehicle_brands ON vehicle_brands.id = brand_id WHERE vehicle_models.id = ${modelId} OR (type = ${quote(type)} AND lower(vehicle_brands.name) = lower(${quote(brand)}) AND lower(vehicle_models.name) = lower(${quote(model)})) ORDER BY vehicle_models.id = ${modelId} DESC LIMIT 1 ON CONFLICT DO NOTHING`
        )
      }
    }
  }
}

const places = read("postcodes.csv")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((line) => line.split(",").map((cell) => cell.trim()))
for (let at = 0; at < places.length; at += 200) {
  const rows = places
    .slice(at, at + 200)
    .map(
      ([state, city, code]) =>
        `(${idOf(code, city, state)}, ${quote(code)}, ${quote(city)}, ${quote(state)}, ${now})`
    )
  statements.push(
    `INSERT INTO postcodes (id, postcode, city, state, created_at) VALUES ${rows.join(", ")} ON CONFLICT DO NOTHING`
  )
}

const folder = mkdtempSync(join(tmpdir(), "seed-system-"))
const file = join(folder, "seed.sql")
writeFileSync(file, `${statements.join(";\n")};\n`)
console.log(
  `Database: ${process.argv.includes("--remote") ? "LIVE (remote)" : "local"}`
)
const { status } = spawnSync(
  "npx",
  [
    "wrangler",
    "d1",
    "execute",
    "DB",
    "--local",
    "--yes",
    "--file",
    file,
    ...process.argv.slice(2),
  ].filter((arg, _, args) => arg !== "--local" || !args.includes("--remote")),
  { stdio: ["inherit", "ignore", "inherit"] }
)
rmSync(folder, { recursive: true })
if (status !== 0) {
  process.exit(status ?? 1)
}
console.log("System data ready.")
