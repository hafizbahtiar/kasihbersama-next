export type Mail = {
  to: string
  subject: string
  heading: string
  body: string
  action: { label: string; url: string }
  /** Under the button: what to do when it was not them. */
  note: string
}

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
}
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ENTITIES[c])

const FONT =
  "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
const SMALL = `margin:0;${FONT};font-size:14px;line-height:22px;color:#5c6664`

/**
 * Tables and inline styles, because Outlook and Gmail drop most other CSS. The
 * name beside the logo is text: many inboxes hide pictures at first.
 */
export function renderHtml({ subject, heading, body, action, note }: Mail) {
  const url = escape(action.url)
  const logo = escape(`${new URL(action.url).origin}/brand/mark-512.png`)
  return `<!doctype html>
<html lang="ms">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<title>${escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#ffffff">
<div style="display:none;max-height:0;overflow:hidden">${escape(body)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff">
<tr><td align="center" style="padding:40px 24px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;text-align:left">
<tr><td style="padding-bottom:36px">
<img src="${logo}" width="32" height="27" alt="" style="display:inline-block;vertical-align:middle;border:0">
<span style="${FONT};font-size:18px;font-weight:600;color:#19514f;vertical-align:middle;padding-left:6px">Kasih Bersama</span>
</td></tr>
<tr><td>
<h1 style="margin:0 0 12px;${FONT};font-size:24px;line-height:32px;font-weight:600;color:#111816">${escape(heading)}</h1>
<p style="margin:0 0 28px;${FONT};font-size:16px;line-height:26px;color:#333c3a">${escape(body)}</p>
</td></tr>
<tr><td style="padding-bottom:36px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#19514f" style="border-radius:8px">
<a href="${url}" style="display:inline-block;padding:13px 24px;${FONT};font-size:16px;line-height:22px;font-weight:600;color:#ffffff;text-decoration:none">${escape(action.label)}</a>
</td></tr></table>
</td></tr>
<tr><td style="border-top:1px solid #e3e7e6;padding-top:24px">
<p style="${SMALL}">${escape(note)}</p>
<p style="${SMALL};padding-top:16px">Butang tidak berfungsi? Salin pautan ini ke pelayar anda:<br><a href="${url}" style="color:#19514f;word-break:break-all">${url}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

/** For inboxes that show no HTML. Without it, spam filters trust an email less. */
export const renderText = ({ heading, body, action, note }: Mail) =>
  `${heading}\n\n${body}\n\n${action.label}:\n${action.url}\n\n${note}\n\nKasih Bersama\n`
