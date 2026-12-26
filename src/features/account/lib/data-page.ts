import type { DataSection } from "./data-sections.ts"

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
}
const escape = (text: string) => text.replace(/[&<>"]/g, (c) => ENTITIES[c])

const STYLE = `body{font:16px/1.5 system-ui,sans-serif;color:#1c2423;max-width:46rem;margin:0 auto;padding:2rem 1rem}
h1{font-size:1.75rem;margin:0}h2{font-size:1.25rem;margin:2.5rem 0 .5rem}h3{font-size:1rem;margin:0 0 .25rem}
p{color:#5c6664;margin:.25rem 0}article{border-top:1px solid #dde3e2;padding:1rem 0;break-inside:avoid}
dl{display:grid;grid-template-columns:minmax(8rem,12rem) 1fr;gap:.125rem 1rem;margin:0}dt{color:#5c6664}
dd{margin:0;overflow-wrap:anywhere;white-space:pre-wrap}img{display:block;max-width:100%;max-height:40rem;margin-top:.75rem}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{border-top:1px solid #dde3e2;padding:.375rem 0 .375rem .5rem;text-align:right}td{white-space:nowrap}th:first-child,td:first-child{padding-left:0;text-align:left;white-space:normal}`

/**
 * One page that opens in any browser without the internet, with the pictures
 * inside it. In parts, so only one picture is in memory at a time.
 */
export async function* dataPage(
  { title: pageTitle, notes }: { title: string; notes: string[] },
  sections: DataSection[],
  avatar: () => Promise<ArrayBuffer | undefined>,
  photo: (photoId: string) => Promise<ArrayBuffer | undefined>
) {
  // No script can run in it, whatever someone typed into a record.
  yield `<!doctype html>
<html lang="ms"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(pageTitle)}, Kasih Bersama</title><style>${STYLE}</style></head><body>
<h1>${escape(pageTitle)}</h1>${notes.map((note) => `<p>${escape(note)}</p>`).join("")}`
  yield await picture(avatar, "Gambar profil")
  for (const { title, entries, table } of sections) {
    yield `<section><h2>${escape(title)}</h2>${table ? asTable(table) : ""}`
    if (!entries.length && !table) {
      yield "<p>Tiada rekod.</p>"
    }
    for (const entry of entries) {
      yield `<article><h3>${escape(entry.title)}</h3><dl>${entry.facts
        .map(
          ([label, value]) =>
            `<dt>${escape(label)}</dt><dd>${escape(value)}</dd>`
        )
        .join("")}</dl>`
      const { photoId } = entry
      if (photoId) {
        yield await picture(() => photo(photoId), "Gambar resit", true)
      }
      yield "</article>"
    }
    yield "</section>"
  }
  // Without it, a download cut short would look like all there is.
  yield "<p>Tamat.</p></body></html>\n"
}

const asTable = ([head, ...rows]: string[][]) =>
  `<table><tr>${head.map((cell) => `<th>${escape(cell)}</th>`).join("")}</tr>${rows
    .map(
      (row) =>
        `<tr>${row.map((cell) => `<td>${escape(cell)}</td>`).join("")}</tr>`
    )
    .join("")}</table>`

async function picture(
  read: () => Promise<ArrayBuffer | undefined>,
  alt: string,
  isExpected = false
) {
  let content: ArrayBuffer | undefined
  let failed = false
  try {
    content = await read()
  } catch {
    failed = true
  }
  if (content) {
    return `<img alt="${alt}" src="data:image/jpeg;base64,${Buffer.from(content).toString("base64")}">`
  }
  return failed || isExpected
    ? `<p>${alt} tidak dapat dimuatkan. Muat turun gambar ini daripada aplikasi.</p>`
    : ""
}
