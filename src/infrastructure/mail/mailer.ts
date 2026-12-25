import { renderHtml, renderText, type Mail } from "./template.ts"

export type { Mail }

export interface Mailer {
  send(mail: Mail): Promise<void>
}

export class ResendMailer implements Mailer {
  private readonly apiKey: string
  private readonly from: string

  constructor(apiKey: string, from: string) {
    this.apiKey = apiKey
    this.from = from
  }

  async send(mail: Mail) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.from,
        to: [mail.to],
        subject: mail.subject,
        html: renderHtml(mail),
        text: renderText(mail),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      throw new Error(`Resend answered ${response.status}.`)
    }
  }
}

/**
 * Development only: prints the link, which signs people in, and puts the email
 * in Mailpit's inbox when that is running. Nothing leaves this computer.
 */
export class LocalMailer implements Mailer {
  async send(mail: Mail) {
    console.info(
      `[mail] ${mail.subject} -> ${mail.to}\n       ${mail.action.url}`
    )
    await fetch("http://127.0.0.1:8025/api/v1/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        From: { Name: "Kasih Bersama", Email: "no-reply@example.com" },
        To: [{ Email: mail.to }],
        Subject: mail.subject,
        HTML: renderHtml(mail),
        Text: renderText(mail),
      }),
      signal: AbortSignal.timeout(2_000),
    }).then(
      (response) => {
        if (!response.ok) {
          console.warn(`[mail] Mailpit answered ${response.status}.`)
        }
      },
      () => console.info("[mail] Mailpit is not running.")
    )
  }
}
