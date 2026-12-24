import { defineConfig } from "drizzle-kit"

// Only generates SQL. Wrangler applies it: see the db:migrate scripts.
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/infrastructure/database/schema/index.ts",
  out: "./src/infrastructure/database/migrations",
  casing: "snake_case",
})
