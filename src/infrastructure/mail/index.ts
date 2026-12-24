import "server-only"

import { getCloudflareContext } from "@opennextjs/cloudflare"

import { ConsoleMailer, ResendMailer, type Mailer } from "./mailer"

/** In production, only what is set on Cloudflare counts, as with APP_URL. */
export function getMailer(): Mailer {
  const isLive = process.env.NODE_ENV === "production"
  const { RESEND_API_KEY, MAIL_FROM } = isLive
    ? getCloudflareContext().env
    : process.env
  if (RESEND_API_KEY && MAIL_FROM) {
    return new ResendMailer(RESEND_API_KEY, MAIL_FROM)
  }
  if (isLive) {
    throw new Error("Set RESEND_API_KEY and MAIL_FROM to send email.")
  }
  return new ConsoleMailer()
}
