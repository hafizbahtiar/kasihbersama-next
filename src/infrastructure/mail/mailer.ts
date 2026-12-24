export type Mail = {
  to: string
  subject: string
  heading: string
  body: string
  action: { label: string; url: string }
}

export interface Mailer {
  send(mail: Mail): Promise<void>
}

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
}
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ENTITIES[c])

const render = ({
  heading,
  body,
  action,
}: Mail) => `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#111">
  <h1 style="font-size:20px">${escape(heading)}</h1>
  <p style="line-height:1.6">${escape(body)}</p>
  <p><a href="${escape(action.url)}" style="display:inline-block;background:#2a514e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${escape(action.label)}</a></p>
  <p style="color:#666;font-size:13px;line-height:1.6">Jika butang itu tidak berfungsi, salin pautan ini:<br>${escape(action.url)}</p>
</div>`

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
        html: render(mail),
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      throw new Error(`Resend answered ${response.status}.`)
    }
  }
}

/** Development only: the link it prints signs people in. */
export class ConsoleMailer implements Mailer {
  async send({ to, subject, action }: Mail) {
    console.info(`[mail] ${subject} -> ${to}\n       ${action.url}`)
  }
}
