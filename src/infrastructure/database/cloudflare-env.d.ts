import type { D1Database, R2Bucket } from "@cloudflare/workers-types"

declare global {
  /** The bindings and vars in wrangler.jsonc. */
  interface CloudflareEnv {
    DB: D1Database
    FILES: R2Bucket
    APP_URL?: string
    DATA_KEY?: string
    MAIL_FROM?: string
    /** Reads receipts. Without it, only that is off. */
    COMMANDCODE_API_KEY?: string
    MYINVOIS_CLIENT_ID?: string
    MYINVOIS_CLIENT_SECRET?: string
    MYINVOIS_API_URL?: string
    RESEND_API_KEY?: string
  }
}
