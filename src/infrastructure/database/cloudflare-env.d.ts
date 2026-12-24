import type { D1Database } from "@cloudflare/workers-types"

declare global {
  /** The bindings and vars in wrangler.jsonc. */
  interface CloudflareEnv {
    DB: D1Database
    APP_URL?: string
    DATA_KEY?: string
    MAIL_FROM?: string
    RESEND_API_KEY?: string
  }
}
