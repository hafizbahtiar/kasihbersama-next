import assert from "node:assert/strict"
import { test } from "node:test"

import { renderHtml, renderText } from "./template.ts"

const mail = {
  to: "siti@example.com",
  subject: "Tajuk",
  heading: 'Passkey "<b>" ditambah',
  body: "Isi & lain",
  action: { label: "Buka", url: "https://app.test/verify-email#token=a&b=1" },
  note: "Nota <script>",
}

test("nothing in an email becomes HTML, and its link stays whole", () => {
  const html = renderHtml(mail)
  assert.doesNotMatch(html, /<b>|<script>/)
  assert.match(html, /Passkey &quot;&lt;b&gt;&quot; ditambah/)
  assert.ok(
    html.includes('href="https://app.test/verify-email#token=a&amp;b=1"')
  )
  assert.ok(html.includes('src="https://app.test/brand/mark-512.png"'))
})

test("the plain text has everything the HTML has", () => {
  const text = renderText(mail)
  for (const part of [mail.heading, mail.body, mail.action.url, mail.note]) {
    assert.ok(text.includes(part))
  }
})
