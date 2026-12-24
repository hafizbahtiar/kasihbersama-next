import "server-only"

import { ConsoleMailer, ResendMailer, type Mailer } from "./mailer"

export function getMailer(): Mailer {
  const { RESEND_API_KEY, MAIL_FROM, NODE_ENV } = process.env
  if (RESEND_API_KEY && MAIL_FROM) {
    return new ResendMailer(RESEND_API_KEY, MAIL_FROM)
  }
  if (NODE_ENV === "production") {
    throw new Error("Set RESEND_API_KEY and MAIL_FROM to send email.")
  }
  return new ConsoleMailer()
}
